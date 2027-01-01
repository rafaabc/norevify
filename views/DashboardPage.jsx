'use client';
import { useState, useEffect } from 'react';
import Link from 'next/link';
import { useTranslation } from 'react-i18next';
import { expensesApi } from '@/services/apiService.js';
import { useAuth } from '@/context/AuthContext.jsx';
import { Gauge } from '@/components/Gauge.jsx';
import MonthlyTrendChart from '@/components/charts/MonthlyTrendChart.jsx';
import CategoryDonut from '@/components/charts/CategoryDonut.jsx';
import Loading from '@/components/Loading.jsx';
import ErrorBanner from '@/components/ErrorBanner.jsx';
import PageTitle from '@/components/PageTitle.jsx';
import {
  aggregateByMonth,
  aggregateByCategory,
  computeMtd,
  computeYtd,
  computeFuelShare,
  computeAvgMonthly,
} from '@/utils/aggregations.js';
import { formatDate, currentYear, getMonthName } from '@/utils/formatDate.js';
import { formatCurrency } from '@/utils/formatCurrency.js';
import { categoryLabel } from '@/utils/categories.js';
import styles from './DashboardPage.module.css';

export default function DashboardPage() {
  const { t } = useTranslation();
  const { currency } = useAuth();
  const [expenses, setExpenses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const thisYear = currentYear();
  const [selectedYear, setSelectedYear] = useState(thisYear);

  useEffect(() => {
    let cancelled = false;

    async function fetchData() {
      setLoading(true);
      setError('');
      try {
        const data = await expensesApi.list();
        if (!cancelled) setExpenses(data);
      } catch (err) {
        if (!cancelled) setError(err.message);
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    void fetchData();
    return () => {
      cancelled = true;
    };
  }, []);

  if (loading) return <Loading />;
  if (error) return <ErrorBanner message={error} />;

  const years = [...new Set([thisYear, ...expenses.map((e) => Number(e.date.slice(0, 4)))])].sort(
    (x, y) => y - x,
  );
  const yearExpenses = expenses.filter((e) => e.date.startsWith(String(selectedYear)));
  const isCurrentYear = selectedYear === thisYear;

  const ytd = computeYtd(yearExpenses, new Date(selectedYear, 0, 1));
  const fuelShare = computeFuelShare(yearExpenses);

  const monthlyData = aggregateByMonth(yearExpenses);
  const avgMonthly = computeAvgMonthly(monthlyData);

  const categoryData = aggregateByCategory(yearExpenses);

  const peakMonth = monthlyData.length > 0 ? Math.max(...monthlyData.map((m) => m.total)) : 0;

  // A closed year has no "this month", so the first card shows its peak month instead.
  let firstCard;
  if (isCurrentYear) {
    const mtd = computeMtd(yearExpenses);
    firstCard = {
      label: t('dashboard.thisMonth'),
      value: mtd,
      percent: peakMonth > 0 ? Math.min(100, Math.round((mtd / peakMonth) * 100)) : 0,
      redlineAt: 90,
    };
  } else {
    const peak = monthlyData.find((m) => m.total === peakMonth);
    firstCard = {
      label: t('dashboard.peakMonth', { month: getMonthName(Number(peak.month.slice(5))) }),
      value: peak.total,
      percent: 100,
      redlineAt: 100,
    };
  }

  const recentExpenses = [...yearExpenses]
    .sort((a, b) => new Date(b.date) - new Date(a.date))
    .slice(0, 5);

  return (
    <div className={styles.page}>
      <div className={styles.header}>
        <PageTitle>{t('dashboard.heading')}</PageTitle>
        {years.length > 1 && (
          <div className={styles.yearFilter} role="group" aria-label={t('dashboard.yearFilter')}>
            {years.map((year) => (
              <button
                key={year}
                type="button"
                className={`btn ${year === selectedYear ? 'btn-primary' : 'btn-secondary'}`}
                aria-pressed={year === selectedYear}
                onClick={() => setSelectedYear(year)}
              >
                {year}
              </button>
            ))}
          </div>
        )}
      </div>

      <div className={styles.kpiRow}>
        <div className={styles.gaugeCard}>
          <Gauge
            label={firstCard.label}
            value={formatCurrency(firstCard.value, currency)}
            percent={firstCard.percent}
            redlineAt={firstCard.redlineAt}
          />
        </div>
        <div className={styles.gaugeCard}>
          <Gauge
            label={`${t('dashboard.totalSpent')} ${selectedYear}`}
            value={formatCurrency(ytd, currency)}
            percent={
              avgMonthly > 0 ? Math.min(100, Math.round((ytd / (avgMonthly * 12)) * 100)) : 0
            }
            redlineAt={85}
          />
        </div>
        <div className={styles.gaugeCard}>
          <Gauge
            label={t('dashboard.avgMonthly')}
            value={formatCurrency(avgMonthly, currency)}
            percent={peakMonth > 0 ? Math.min(100, Math.round((avgMonthly / peakMonth) * 100)) : 0}
            redlineAt={80}
          />
        </div>
        <div className={styles.gaugeCard}>
          <Gauge
            label={t('dashboard.fuelShare')}
            value={`${fuelShare}%`}
            percent={fuelShare}
            redlineAt={60}
          />
        </div>
      </div>

      <div className={styles.chartsRow}>
        <div className={styles.chartCard}>
          <h2 className={styles.sectionTitle}>
            {t('dashboard.monthlySpend', { year: selectedYear })}
          </h2>
          <MonthlyTrendChart data={monthlyData} />
        </div>
        <div className={styles.chartCard}>
          <h2 className={styles.sectionTitle}>{t('dashboard.byCategory')}</h2>
          <CategoryDonut data={categoryData} currency={currency} />
        </div>
      </div>

      <div className={styles.recentCard}>
        <div className={styles.recentHeader}>
          <h2 className={styles.sectionTitle}>{t('dashboard.recentExpenses')}</h2>
          <Link href="/expenses" className={styles.viewAll}>
            View all →
          </Link>
        </div>

        {recentExpenses.length === 0 ? (
          <p className="text-muted text-center" style={{ padding: '2rem 0' }}>
            {t('dashboard.noExpenses')}
          </p>
        ) : (
          <div style={{ overflowX: 'auto' }}>
            <table className={styles.recentTable}>
              <thead>
                <tr>
                  <th scope="col" className={styles.thDate}>
                    {t('dashboard.date')}
                  </th>
                  <th scope="col" className={styles.thCategory}>
                    {t('dashboard.category')}
                  </th>
                  <th scope="col" className={`num ${styles.thAmount}`}>
                    {t('dashboard.amount')}
                  </th>
                </tr>
              </thead>
              <tbody>
                {recentExpenses.map((exp) => (
                  <tr key={exp.id}>
                    <td className={styles.dateCell}>{formatDate(exp.date)}</td>
                    <td>
                      <span className="badge" data-cat={exp.category}>
                        {categoryLabel(exp.category, t)}
                      </span>
                    </td>
                    <td className={`num ${styles.amountCell}`}>
                      {formatCurrency(exp.amount, currency)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
