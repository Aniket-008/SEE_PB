import { format, setDate, subMonths } from 'date-fns';
import { Budget, Transaction, TransactionCategory } from '../types/finance';
import { categorizeTransaction } from './categorizer';
import { generateId } from './formatters';

function buildDateInMonth(monthsAgo: number, day: number): string {
  const targetMonth = subMonths(new Date(), monthsAgo);
  const today = new Date();
  const maxDay =
    monthsAgo === 0
      ? Math.max(1, today.getDate())
      : new Date(targetMonth.getFullYear(), targetMonth.getMonth() + 1, 0).getDate();
  const safeDay = Math.min(day, maxDay);
  return format(setDate(targetMonth, safeDay), 'yyyy-MM-dd');
}

function buildTimestamp(dateStr: string, hour: number, minute: number): string {
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(y, (m || 1) - 1, d || 1, hour, minute, 0, 0);
  return dt.toISOString();
}

interface RawDemoEntry {
  title: string;
  amount: number;
  monthsAgo: number;
  day: number;
  hour?: number;
  minute?: number;
  type: 'income' | 'expense';
  paymentMethod: Transaction['paymentMethod'];
  description: string;
  explicitCategory?: TransactionCategory;
}

export function createDemoTransactions(): Transaction[] {
  const rawEntries: RawDemoEntry[] = [
    // =========================================================================
    // CURRENT MONTH (monthsAgo = 0)
    // Exact totals: Expenses = ₹18,450 | Income = ₹35,000 | Count = 28
    // Breakdown: Food ₹5,904 | Shopping ₹5,166 | Transport ₹3,321
    //            Bills ₹1,845 | Entertainment ₹1,292 | Others ₹922
    // =========================================================================

    // Top 5 most recent (days 8–10, latest timestamps)
    {
      title: 'Zomato',
      amount: 485,
      monthsAgo: 0,
      day: 10,
      hour: 14,
      minute: 20,
      type: 'expense',
      paymentMethod: 'UPI',
      description: 'Lunch bowl & iced latte order via UPI',
    },
    {
      title: 'Amazon',
      amount: 1899,
      monthsAgo: 0,
      day: 10,
      hour: 11,
      minute: 40,
      type: 'expense',
      paymentMethod: 'Debit Card',
      description: 'Desk organizer & wireless mouse',
    },
    {
      title: 'Salary Credit',
      amount: 30000,
      monthsAgo: 0,
      day: 9,
      hour: 18,
      minute: 10,
      type: 'income',
      paymentMethod: 'Net Banking',
      description: 'Monthly salary credited via NEFT',
    },
    {
      title: 'Uber',
      amount: 385,
      monthsAgo: 0,
      day: 9,
      hour: 9,
      minute: 35,
      type: 'expense',
      paymentMethod: 'UPI',
      description: 'Morning cab ride to office',
    },
    {
      title: 'Electricity Bill',
      amount: 1245,
      monthsAgo: 0,
      day: 8,
      hour: 16,
      minute: 45,
      type: 'expense',
      paymentMethod: 'Net Banking',
      description: 'BESCOM monthly electricity bill',
    },

    // Remaining Income (1 more -> total income = ₹35,000)
    {
      title: 'Freelance UI Project',
      amount: 5000,
      monthsAgo: 0,
      day: 3,
      hour: 15,
      minute: 10,
      type: 'income',
      paymentMethod: 'UPI',
      description: 'Client design sprint milestone via Google Pay',
    },

    // Remaining Food & Dining (6 more -> 485 + 640 + 490 + 820 + 569 + 1450 + 1450 = ₹5,904)
    {
      title: 'Swiggy',
      amount: 640,
      monthsAgo: 0,
      day: 7,
      hour: 20,
      minute: 15,
      type: 'expense',
      paymentMethod: 'UPI',
      description: 'Dinner order with friends',
    },
    {
      title: 'Third Wave Coffee',
      amount: 490,
      monthsAgo: 0,
      day: 6,
      hour: 17,
      minute: 5,
      type: 'expense',
      paymentMethod: 'UPI',
      description: 'Cold brew and almond croissant',
    },
    {
      title: "Haldiram's",
      amount: 820,
      monthsAgo: 0,
      day: 5,
      hour: 13,
      minute: 30,
      type: 'expense',
      paymentMethod: 'Debit Card',
      description: 'Family lunch & snacks',
    },
    {
      title: 'Starbucks',
      amount: 569,
      monthsAgo: 0,
      day: 4,
      hour: 16,
      minute: 20,
      type: 'expense',
      paymentMethod: 'Credit Card',
      description: 'Coffee & sandwich during work session',
    },
    {
      title: "Domino's Pizza",
      amount: 1450,
      monthsAgo: 0,
      day: 2,
      hour: 21,
      minute: 10,
      type: 'expense',
      paymentMethod: 'UPI',
      description: 'Weekend pizza party order',
    },
    {
      title: 'Bikanervala',
      amount: 1450,
      monthsAgo: 0,
      day: 1,
      hour: 19,
      minute: 40,
      type: 'expense',
      paymentMethod: 'UPI',
      description: 'Monthly sweets & dinner',
    },

    // Remaining Shopping (4 more -> 1899 + 1299 + 999 + 649 + 320 = ₹5,166)
    {
      title: 'Myntra',
      amount: 1299,
      monthsAgo: 0,
      day: 6,
      hour: 15,
      minute: 40,
      type: 'expense',
      paymentMethod: 'UPI',
      description: 'Linen shirt & winter sweatshirt',
    },
    {
      title: 'Flipkart',
      amount: 999,
      monthsAgo: 0,
      day: 4,
      hour: 12,
      minute: 15,
      type: 'expense',
      paymentMethod: 'Credit Card',
      description: 'USB-C hub & phone case',
    },
    {
      title: 'Ajio',
      amount: 649,
      monthsAgo: 0,
      day: 2,
      hour: 18,
      minute: 5,
      type: 'expense',
      paymentMethod: 'UPI',
      description: 'Casual cotton tees',
    },
    {
      title: 'Nykaa',
      amount: 320,
      monthsAgo: 0,
      day: 1,
      hour: 11,
      minute: 25,
      type: 'expense',
      paymentMethod: 'UPI',
      description: 'Skincare essentials',
    },

    // Remaining Transportation (4 more -> 385 + 800 + 1250 + 540 + 346 = ₹3,321)
    {
      title: 'Delhi Metro DMRC',
      amount: 800,
      monthsAgo: 0,
      day: 7,
      hour: 9,
      minute: 10,
      type: 'expense',
      paymentMethod: 'UPI',
      description: 'Monthly metro smart card recharge',
    },
    {
      title: 'Indian Oil Petrol',
      amount: 1250,
      monthsAgo: 0,
      day: 5,
      hour: 18,
      minute: 25,
      type: 'expense',
      paymentMethod: 'Debit Card',
      description: 'Fuel tank refill',
    },
    {
      title: 'Ola',
      amount: 540,
      monthsAgo: 0,
      day: 3,
      hour: 22,
      minute: 15,
      type: 'expense',
      paymentMethod: 'UPI',
      description: 'Late evening cab ride',
    },
    {
      title: 'Rapido',
      amount: 346,
      monthsAgo: 0,
      day: 2,
      hour: 10,
      minute: 50,
      type: 'expense',
      paymentMethod: 'UPI',
      description: 'Quick bike commute rides',
    },

    // Remaining Bills & Utilities (2 more -> 1245 + 399 + 201 = ₹1,845)
    {
      title: 'Airtel Broadband',
      amount: 399,
      monthsAgo: 0,
      day: 4,
      hour: 10,
      minute: 30,
      type: 'expense',
      paymentMethod: 'UPI',
      description: 'High-speed fiber internet bill',
    },
    {
      title: 'Jio Mobile Recharge',
      amount: 201,
      monthsAgo: 0,
      day: 1,
      hour: 8,
      minute: 45,
      type: 'expense',
      paymentMethod: 'UPI',
      description: 'Prepaid mobile data pack',
    },

    // Entertainment (3 -> 674 + 499 + 119 = ₹1,292)
    {
      title: 'BookMyShow PVR',
      amount: 674,
      monthsAgo: 0,
      day: 6,
      hour: 19,
      minute: 15,
      type: 'expense',
      paymentMethod: 'UPI',
      description: 'Weekend movie tickets & popcorn',
    },
    {
      title: 'Netflix',
      amount: 499,
      monthsAgo: 0,
      day: 3,
      hour: 9,
      minute: 0,
      type: 'expense',
      paymentMethod: 'Credit Card',
      description: 'Monthly standard streaming plan',
    },
    {
      title: 'Spotify',
      amount: 119,
      monthsAgo: 0,
      day: 1,
      hour: 7,
      minute: 30,
      type: 'expense',
      paymentMethod: 'UPI',
      description: 'Monthly music subscription',
    },

    // Others (3 -> 420 + 260 + 242 = ₹922)
    {
      title: 'Urban Company Laundry',
      amount: 420,
      monthsAgo: 0,
      day: 5,
      hour: 11,
      minute: 15,
      type: 'expense',
      paymentMethod: 'UPI',
      description: 'Dry cleaning and garment care',
      explicitCategory: 'Others',
    },
    {
      title: 'Blue Dart Courier',
      amount: 260,
      monthsAgo: 0,
      day: 3,
      hour: 14,
      minute: 5,
      type: 'expense',
      paymentMethod: 'UPI',
      description: 'Document parcel dispatch',
      explicitCategory: 'Others',
    },
    {
      title: 'Stationery & Print',
      amount: 242,
      monthsAgo: 0,
      day: 2,
      hour: 13,
      minute: 20,
      type: 'expense',
      paymentMethod: 'Cash',
      description: 'Notebooks and document binding',
      explicitCategory: 'Others',
    },

    // =========================================================================
    // 1 MONTH AGO (monthsAgo = 1)
    // Shopping = ₹4,133 -> Current month ₹5,166 represents +25.0% growth!
    // Total expenses = ₹16,120 | Income = ₹33,500
    // =========================================================================
    {
      title: 'Salary Credit',
      amount: 30000,
      monthsAgo: 1,
      day: 1,
      type: 'income',
      paymentMethod: 'Net Banking',
      description: 'Monthly salary credit',
    },
    {
      title: 'Freelance Consulting',
      amount: 3500,
      monthsAgo: 1,
      day: 14,
      type: 'income',
      paymentMethod: 'UPI',
      description: 'Weekend consulting payment',
    },
    {
      title: 'Flipkart',
      amount: 2450,
      monthsAgo: 1,
      day: 15,
      type: 'expense',
      paymentMethod: 'Credit Card',
      description: 'Wireless earbuds & accessories',
    },
    {
      title: 'Amazon',
      amount: 1683,
      monthsAgo: 1,
      day: 21,
      type: 'expense',
      paymentMethod: 'UPI',
      description: 'Home & desk supplies',
    },
    {
      title: 'Zomato',
      amount: 2890,
      monthsAgo: 1,
      day: 10,
      type: 'expense',
      paymentMethod: 'UPI',
      description: 'Food orders across the month',
    },
    {
      title: 'Swiggy',
      amount: 2150,
      monthsAgo: 1,
      day: 19,
      type: 'expense',
      paymentMethod: 'UPI',
      description: 'Weekend lunches & coffee',
    },
    {
      title: 'BESCOM Electricity',
      amount: 2450,
      monthsAgo: 1,
      day: 8,
      type: 'expense',
      paymentMethod: 'Net Banking',
      description: 'Electricity & broadband utility bills',
    },
    {
      title: 'Uber',
      amount: 2950,
      monthsAgo: 1,
      day: 18,
      type: 'expense',
      paymentMethod: 'UPI',
      description: 'City rides & airport drop',
    },
    {
      title: 'BookMyShow PVR',
      amount: 1107,
      monthsAgo: 1,
      day: 24,
      type: 'expense',
      paymentMethod: 'UPI',
      description: 'Movie night & OTT renewals',
    },

    // =========================================================================
    // 2 MONTHS AGO (monthsAgo = 2) -> Expenses: ₹14,680 | Income: ₹32,000
    // =========================================================================
    {
      title: 'Salary Credit',
      amount: 32000,
      monthsAgo: 2,
      day: 1,
      type: 'income',
      paymentMethod: 'Net Banking',
      description: 'Monthly salary credit',
    },
    {
      title: 'Swiggy',
      amount: 4620,
      monthsAgo: 2,
      day: 11,
      type: 'expense',
      paymentMethod: 'UPI',
      description: 'Dining & meal deliveries',
    },
    {
      title: 'Amazon',
      amount: 3890,
      monthsAgo: 2,
      day: 19,
      type: 'expense',
      paymentMethod: 'UPI',
      description: 'Running shoes & apparel',
    },
    {
      title: 'Delhi Metro DMRC',
      amount: 2650,
      monthsAgo: 2,
      day: 14,
      type: 'expense',
      paymentMethod: 'UPI',
      description: 'Daily commute & fuel',
    },
    {
      title: 'Airtel Broadband',
      amount: 2140,
      monthsAgo: 2,
      day: 9,
      type: 'expense',
      paymentMethod: 'Net Banking',
      description: 'Internet and utility bills',
    },
    {
      title: 'Netflix',
      amount: 1380,
      monthsAgo: 2,
      day: 6,
      type: 'expense',
      paymentMethod: 'Credit Card',
      description: 'Streaming & weekend cinema',
    },

    // =========================================================================
    // 3 MONTHS AGO (monthsAgo = 3) -> Expenses: ₹17,240 | Income: ₹32,000
    // =========================================================================
    {
      title: 'Salary Credit',
      amount: 32000,
      monthsAgo: 3,
      day: 2,
      type: 'income',
      paymentMethod: 'Net Banking',
      description: 'Monthly salary credit',
    },
    {
      title: 'Zomato',
      amount: 5120,
      monthsAgo: 3,
      day: 12,
      type: 'expense',
      paymentMethod: 'UPI',
      description: 'Dining out & cafe visits',
    },
    {
      title: 'Myntra',
      amount: 4980,
      monthsAgo: 3,
      day: 16,
      type: 'expense',
      paymentMethod: 'Credit Card',
      description: 'Festive wardrobe refresh',
    },
    {
      title: 'Ola',
      amount: 3440,
      monthsAgo: 3,
      day: 21,
      type: 'expense',
      paymentMethod: 'UPI',
      description: 'Intercity travel & cabs',
    },
    {
      title: 'Electricity Bill',
      amount: 2350,
      monthsAgo: 3,
      day: 10,
      type: 'expense',
      paymentMethod: 'Net Banking',
      description: 'Electricity & phone bills',
    },
    {
      title: 'BookMyShow PVR',
      amount: 1350,
      monthsAgo: 3,
      day: 25,
      type: 'expense',
      paymentMethod: 'UPI',
      description: 'Concert & movies',
    },

    // =========================================================================
    // 4 MONTHS AGO (monthsAgo = 4) -> Expenses: ₹13,950 | Income: ₹30,000
    // =========================================================================
    {
      title: 'Salary Credit',
      amount: 30000,
      monthsAgo: 4,
      day: 2,
      type: 'income',
      paymentMethod: 'Net Banking',
      description: 'Monthly salary credit',
    },
    {
      title: 'Swiggy',
      amount: 4450,
      monthsAgo: 4,
      day: 15,
      type: 'expense',
      paymentMethod: 'UPI',
      description: 'Monthly food & coffee',
    },
    {
      title: 'Flipkart',
      amount: 3650,
      monthsAgo: 4,
      day: 18,
      type: 'expense',
      paymentMethod: 'Debit Card',
      description: 'Home electronics & essentials',
    },
    {
      title: 'Uber',
      amount: 2850,
      monthsAgo: 4,
      day: 22,
      type: 'expense',
      paymentMethod: 'UPI',
      description: 'Daily commute expenses',
    },
    {
      title: 'Jio Mobile Recharge',
      amount: 1850,
      monthsAgo: 4,
      day: 8,
      type: 'expense',
      paymentMethod: 'UPI',
      description: 'Internet & electricity utility',
    },
    {
      title: 'Netflix',
      amount: 1150,
      monthsAgo: 4,
      day: 5,
      type: 'expense',
      paymentMethod: 'Credit Card',
      description: 'Subscriptions & leisure',
    },

    // =========================================================================
    // 5 MONTHS AGO (monthsAgo = 5) -> Expenses: ₹15,300 | Income: ₹30,000
    // =========================================================================
    {
      title: 'Salary Credit',
      amount: 30000,
      monthsAgo: 5,
      day: 2,
      type: 'income',
      paymentMethod: 'Net Banking',
      description: 'Monthly salary credit',
    },
    {
      title: 'Zomato',
      amount: 4850,
      monthsAgo: 5,
      day: 14,
      type: 'expense',
      paymentMethod: 'UPI',
      description: 'Restaurants & dining',
    },
    {
      title: 'Amazon',
      amount: 4200,
      monthsAgo: 5,
      day: 19,
      type: 'expense',
      paymentMethod: 'Debit Card',
      description: 'Backpack and desk lamp',
    },
    {
      title: 'Indian Oil Petrol',
      amount: 3150,
      monthsAgo: 5,
      day: 22,
      type: 'expense',
      paymentMethod: 'Debit Card',
      description: 'Fuel and metro commute',
    },
    {
      title: 'BESCOM Electricity',
      amount: 1950,
      monthsAgo: 5,
      day: 9,
      type: 'expense',
      paymentMethod: 'Net Banking',
      description: 'Monthly electricity & WiFi',
    },
    {
      title: 'Spotify',
      amount: 1150,
      monthsAgo: 5,
      day: 5,
      type: 'expense',
      paymentMethod: 'UPI',
      description: 'Streaming & cinema',
    },

    // =========================================================================
    // 6–11 MONTHS AGO (for 1Y and All chart filters)
    // =========================================================================
    {
      title: 'Salary Credit',
      amount: 28000,
      monthsAgo: 6,
      day: 2,
      type: 'income',
      paymentMethod: 'Net Banking',
      description: 'Monthly salary credit',
    },
    {
      title: 'Zomato',
      amount: 4900,
      monthsAgo: 6,
      day: 12,
      type: 'expense',
      paymentMethod: 'UPI',
      description: 'Food & dining',
    },
    {
      title: 'Amazon',
      amount: 8800,
      monthsAgo: 6,
      day: 19,
      type: 'expense',
      paymentMethod: 'Credit Card',
      description: 'Monitor & workstation gear',
    },
    {
      title: 'Salary Credit',
      amount: 28000,
      monthsAgo: 7,
      day: 2,
      type: 'income',
      paymentMethod: 'Net Banking',
      description: 'Monthly salary credit',
    },
    {
      title: 'Swiggy',
      amount: 5400,
      monthsAgo: 7,
      day: 14,
      type: 'expense',
      paymentMethod: 'UPI',
      description: 'Dining & coffee',
    },
    {
      title: 'Uber',
      amount: 6700,
      monthsAgo: 7,
      day: 21,
      type: 'expense',
      paymentMethod: 'UPI',
      description: 'Travel & cabs',
    },
    {
      title: 'Salary Credit',
      amount: 28000,
      monthsAgo: 8,
      day: 2,
      type: 'income',
      paymentMethod: 'Net Banking',
      description: 'Monthly salary credit',
    },
    {
      title: 'Flipkart',
      amount: 7600,
      monthsAgo: 8,
      day: 15,
      type: 'expense',
      paymentMethod: 'Debit Card',
      description: 'Gadgets & apparel',
    },
    {
      title: 'BESCOM Electricity',
      amount: 6900,
      monthsAgo: 8,
      day: 10,
      type: 'expense',
      paymentMethod: 'Net Banking',
      description: 'Rent & utilities',
    },
    {
      title: 'Salary Credit',
      amount: 26000,
      monthsAgo: 9,
      day: 2,
      type: 'income',
      paymentMethod: 'Net Banking',
      description: 'Monthly salary credit',
    },
    {
      title: 'Zomato',
      amount: 6200,
      monthsAgo: 9,
      day: 11,
      type: 'expense',
      paymentMethod: 'UPI',
      description: 'Dining & snacks',
    },
    {
      title: 'Myntra',
      amount: 5400,
      monthsAgo: 9,
      day: 18,
      type: 'expense',
      paymentMethod: 'UPI',
      description: 'Seasonal shopping',
    },
    {
      title: 'Salary Credit',
      amount: 26000,
      monthsAgo: 10,
      day: 2,
      type: 'income',
      paymentMethod: 'Net Banking',
      description: 'Monthly salary credit',
    },
    {
      title: 'Uber',
      amount: 5900,
      monthsAgo: 10,
      day: 17,
      type: 'expense',
      paymentMethod: 'UPI',
      description: 'Monthly commute',
    },
    {
      title: 'Airtel Broadband',
      amount: 7100,
      monthsAgo: 10,
      day: 9,
      type: 'expense',
      paymentMethod: 'Net Banking',
      description: 'Bills & living expenses',
    },
    {
      title: 'Salary Credit',
      amount: 26000,
      monthsAgo: 11,
      day: 2,
      type: 'income',
      paymentMethod: 'Net Banking',
      description: 'Monthly salary credit',
    },
    {
      title: 'Swiggy',
      amount: 5800,
      monthsAgo: 11,
      day: 14,
      type: 'expense',
      paymentMethod: 'UPI',
      description: 'Dining & weekend meals',
    },
    {
      title: 'Amazon',
      amount: 7900,
      monthsAgo: 11,
      day: 20,
      type: 'expense',
      paymentMethod: 'Debit Card',
      description: 'Home essentials',
    },
  ];

  return rawEntries.map((entry, idx) => {
    const date = buildDateInMonth(entry.monthsAgo, entry.day);
    const auto = categorizeTransaction(entry.title, entry.description, entry.type);
    const category = entry.explicitCategory ?? auto.category;
    const hour = entry.hour ?? (10 + (idx % 10));
    const minute = entry.minute ?? ((idx * 7) % 55);
    return {
      id: generateId('demo'),
      title: entry.title,
      amount: entry.amount,
      date,
      type: entry.type,
      category,
      paymentMethod: entry.paymentMethod,
      description: entry.description,
      source: 'demo',
      categorizationMethod: entry.explicitCategory ? 'manual' : 'automatic',
      createdAt: buildTimestamp(date, hour, minute),
    };
  });
}

export function createDemoBudgets(monthKey: string): Budget[] {
  const items: Array<{ category: Budget['category']; limit: number }> = [
    { category: 'Overall', limit: 25000 },
    { category: 'Food & Dining', limit: 7000 },
    { category: 'Shopping', limit: 5000 },
    { category: 'Transportation', limit: 4500 },
    { category: 'Bills & Utilities', limit: 3000 },
    { category: 'Entertainment', limit: 2000 },
    { category: 'Others', limit: 1500 },
  ];

  return items.map((item) => ({
    id: generateId('bdg'),
    category: item.category,
    monthlyLimit: item.limit,
    month: monthKey,
  }));
}
