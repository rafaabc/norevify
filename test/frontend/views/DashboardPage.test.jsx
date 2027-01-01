import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, act, fireEvent } from '@testing-library/react';
import DashboardPage from '@/views/DashboardPage';

vi.mock('react-i18next', () => ({ useTranslation: () => ({ t: (k) => k }) }));
vi.mock('@/i18n/index.js', () => ({ default: { language: 'en', changeLanguage: vi.fn() } }));
vi.mock('@/views/DashboardPage.module.css', () => ({ default: {} }));
vi.mock('@/components/Loading.jsx', () => ({ default: () => <div data-testid="loading" /> }));
vi.mock('@/components/Gauge.jsx', () => ({
  Gauge: ({ label, value }) => (
    <div data-testid="gauge">
      <span>{label}</span>
      <span>{value}</span>
    </div>
  ),
}));
vi.mock('@/components/charts/MonthlyTrendChart.jsx', () => ({
  default: () => <svg data-testid="monthly-chart" />,
}));
vi.mock('@/components/charts/CategoryDonut.jsx', () => ({
  default: () => <svg data-testid="donut-chart" />,
}));
vi.mock('@/utils/formatDate.js', () => ({
  formatDate: (d) => d,
  currentYear: () => new Date().getFullYear(),
  getMonthName: (m) => `month-${m}`,
}));
vi.mock('@/utils/formatCurrency.js', () => ({ formatCurrency: (v) => String(v) }));

vi.mock('@/context/AuthContext.jsx', () => ({
  useAuth: () => ({ currency: 'BRL' }),
}));

const mockList = vi.fn();
vi.mock('@/services/apiService.js', () => ({
  expensesApi: { list: () => mockList() },
}));

const expenses = [
  { id: 'e1', date: `${new Date().getFullYear()}-01-15`, category: 'Fuel', amount: 200 },
  { id: 'e2', date: `${new Date().getFullYear()}-02-10`, category: 'Maintenance', amount: 300 },
];

describe('DashboardPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockList.mockResolvedValue(expenses);
  });

  it('should render loading initially', () => {
    mockList.mockReturnValue(new Promise(() => {}));
    render(<DashboardPage />);
    expect(screen.getByTestId('loading')).toBeInTheDocument();
  });

  it('should render KPI cards after load', async () => {
    await act(async () => {
      render(<DashboardPage />);
    });
    const cards = screen.getAllByTestId('gauge');
    expect(cards.length).toBeGreaterThanOrEqual(4);
  });

  it('should render dashboard heading', async () => {
    await act(async () => {
      render(<DashboardPage />);
    });
    expect(screen.getByText('dashboard.heading')).toBeInTheDocument();
  });

  it('should render recent expenses table when data exists', async () => {
    await act(async () => {
      render(<DashboardPage />);
    });
    expect(screen.getByText('dashboard.recentExpenses')).toBeInTheDocument();
  });

  it('should show error banner when fetch fails', async () => {
    mockList.mockRejectedValue(new Error('api down'));
    await act(async () => {
      render(<DashboardPage />);
    });
    expect(screen.getByRole('alert')).toHaveTextContent('api down');
  });

  it('should render no-expenses message when list is empty', async () => {
    mockList.mockResolvedValue([]);
    await act(async () => {
      render(<DashboardPage />);
    });
    expect(screen.getByText('dashboard.noExpenses')).toBeInTheDocument();
  });
});

describe('DashboardPage year filter', () => {
  const year = new Date().getFullYear();
  const current = { id: 'c1', date: `${year}-01-01`, category: 'Parking', amount: 70 };
  const past = [
    { id: 'p1', date: `${year - 1}-03-05`, category: 'Fuel', amount: 400 },
    { id: 'p2', date: `${year - 1}-12-31`, category: 'Toll', amount: 150 },
  ];

  const renderPage = async (data) => {
    mockList.mockResolvedValue(data);
    render(<DashboardPage />);
    await screen.findAllByTestId('gauge');
  };
  const gauges = () => screen.getAllByTestId('gauge').map((g) => g.textContent);
  const yearButton = (y) => screen.queryByRole('button', { name: String(y) });

  beforeEach(() => vi.clearAllMocks());

  it('should show only the current year by default', async () => {
    await renderPage([current, ...past]);

    expect(yearButton(year)).toHaveAttribute('aria-pressed', 'true');
    expect(gauges()).toContain(`dashboard.totalSpent ${year}70`);
    expect(screen.queryByText(`${year - 1}-03-05`)).not.toBeInTheDocument();
  });

  it('should offer the current year and each year with expenses, newest first', async () => {
    await renderPage([{ ...past[0], id: 'o1', date: `${year - 3}-06-01` }, ...past]);

    const labels = screen.getAllByRole('button').map((b) => b.textContent);
    expect(labels).toEqual([String(year), String(year - 1), String(year - 3)]);
  });

  it('should show the chosen past year with its peak month', async () => {
    await renderPage([current, ...past]);
    fireEvent.click(yearButton(year - 1));

    expect(yearButton(year - 1)).toHaveAttribute('aria-pressed', 'true');
    expect(gauges()[0]).toBe('dashboard.peakMonth400');
    expect(gauges()).toContain(`dashboard.totalSpent ${year - 1}550`);
    expect(screen.getByText(`${year - 1}-12-31`)).toBeInTheDocument();
    expect(screen.queryByText(`${year}-01-01`)).not.toBeInTheDocument();
  });

  it('should keep past years reachable when the current year is empty', async () => {
    await renderPage(past);

    expect(gauges()).toContain(`dashboard.totalSpent ${year}0`);
    expect(screen.getByText('dashboard.noExpenses')).toBeInTheDocument();
    expect(yearButton(year - 1)).toBeInTheDocument();
  });

  it('should hide the year buttons when there is only the current year', async () => {
    await renderPage([current]);

    expect(screen.queryByRole('button')).not.toBeInTheDocument();
  });
});
