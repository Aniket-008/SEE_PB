import {
  ExpenseCategory,
  IncomeCategory,
  TransactionCategory,
  TransactionType,
} from '../types/finance';

interface CategoryRule {
  category: ExpenseCategory;
  keywords: string[];
}

interface IncomeCategoryRule {
  category: IncomeCategory;
  keywords: string[];
}

const EXPENSE_RULES: CategoryRule[] = [
  {
    category: 'Groceries',
    keywords: [
      'zepto',
      'blinkit',
      'instamart',
      'bigbasket',
      'bbnow',
      'dmart',
      'd-mart',
      'jiomart',
      'reliance smart',
      'reliance fresh',
      'more supermarket',
      'nature basket',
      'spencers',
      'grocery',
      'groceries',
      'supermarket',
      'kirana',
      'vegetables',
      'fruits',
      'milk',
      'dairy',
      'mother dairy',
      'amul',
      'country delight',
      'licious',
    ],
  },
  {
    category: 'Food & Dining',
    keywords: [
      'zomato',
      'swiggy',
      'eatsure',
      'dominos',
      "domino's",
      'pizza',
      'pizza hut',
      'mcdonalds',
      'kfc',
      'burger king',
      'subway',
      'starbucks',
      'cafe coffee day',
      'ccd',
      'third wave coffee',
      'blue tokai',
      'chai point',
      'chaayos',
      'haldiram',
      "haldiram's",
      'bikanervala',
      'barbeque nation',
      'behrouz',
      'faasos',
      'oven story',
      'wow momo',
      'restaurant',
      'cafe',
      'bistro',
      'bakery',
      'biryani',
      'dhaba',
      'canteen',
      'mess',
      'tiffin',
      'lunch',
      'dinner',
      'breakfast',
      'snacks',
      'coffee',
      'tea stall',
      'food',
      'dining',
    ],
  },
  {
    category: 'Transportation',
    keywords: [
      'uber',
      'ola',
      'rapido',
      'namma yatri',
      'blusmart',
      'indrive',
      'meru',
      'metro',
      'dmrc',
      'bmrcl',
      'mmrda',
      'bmtc',
      'best bus',
      'dtc',
      'auto rickshaw',
      'cab',
      'taxi',
      'petrol',
      'diesel',
      'fuel',
      'indian oil',
      'iocl',
      'bharat petroleum',
      'bpcl',
      'hpcl',
      'shell',
      'fastag',
      'toll',
      'parking',
      'commute',
    ],
  },
  {
    category: 'Shopping',
    keywords: [
      'amazon',
      'flipkart',
      'myntra',
      'ajio',
      'nykaa',
      'meesho',
      'tata cliq',
      'croma',
      'reliance digital',
      'vijay sales',
      'decathlon',
      'zara',
      'h&m',
      'uniqlo',
      'westside',
      'pantaloons',
      'lifestyle',
      'shoppers stop',
      'lenskart',
      'boat',
      'apple store',
      'ikea',
      'pepperfry',
      'urban ladder',
      'shopping',
      'apparel',
      'clothing',
      'shoes',
      'electronics',
    ],
  },
  {
    category: 'Entertainment',
    keywords: [
      'netflix',
      'spotify',
      'amazon prime',
      'prime video',
      'hotstar',
      'disney',
      'jiocinema',
      'sonyliv',
      'zee5',
      'youtube premium',
      'apple music',
      'jiosaavn',
      'gaana',
      'bookmyshow',
      'pvr',
      'inox',
      'cinepolis',
      'movie',
      'cinema',
      'concert',
      'gaming',
      'steam',
      'playstation',
      'xbox',
      'xbox pass',
      'bowling',
      'amusement',
    ],
  },
  {
    category: 'Bills & Utilities',
    keywords: [
      'electricity',
      'bescom',
      'tata power',
      'adani electricity',
      'msedcl',
      'torrent power',
      'bses',
      'water bill',
      'gas bill',
      'indane',
      'bharat gas',
      'hp gas',
      'mahanagar gas',
      'igl',
      'broadband',
      'act fibernet',
      'jiofiber',
      'airtel xstream',
      'hathway',
      'wifi',
      'internet',
      'mobile recharge',
      'recharge',
      'jio',
      'airtel',
      'vodafone',
      'vi postpaid',
      'bsnl',
      'postpaid',
      'prepaid',
      'dth',
      'tata play',
      'dish tv',
      'rent',
      'maintenance',
      'utility',
      'utilities',
      'bill payment',
    ],
  },
  {
    category: 'Education',
    keywords: [
      'college',
      'university',
      'tuition',
      'school fee',
      'college fee',
      'exam fee',
      'semester fee',
      'udemy',
      'coursera',
      'edx',
      'upgrad',
      'unacademy',
      'byjus',
      'physics wallah',
      'pw',
      'scaler',
      'leetcode',
      'geeksforgeeks',
      'skillshare',
      'kindle',
      'books',
      'bookstore',
      'crossword',
      'sapna book',
      'stationery',
      'notebook',
      'course',
      'certification',
      'workshop',
      'library',
    ],
  },
  {
    category: 'Healthcare',
    keywords: [
      'pharmacy',
      'pharmeasy',
      '1mg',
      'tata 1mg',
      'netmeds',
      'apollo',
      'medplus',
      'hospital',
      'clinic',
      'doctor',
      'dentist',
      'dental',
      'medical',
      'medicine',
      'diagnostic',
      'pathology',
      'lal pathlabs',
      'thyrocare',
      'practo',
      'cult.fit',
      'health',
      'checkup',
      'lab test',
    ],
  },
  {
    category: 'Travel',
    keywords: [
      'irctc',
      'makemytrip',
      'mmt',
      'goibibo',
      'cleartrip',
      'easemytrip',
      'yatra',
      'ixigo',
      'indigo',
      'air india',
      'vistara',
      'spicejet',
      'akasa',
      'redbus',
      'abhibus',
      'oyo',
      'airbnb',
      'treebo',
      'fabhotel',
      'taj hotel',
      'marriott',
      'hotel',
      'flight',
      'train',
      'railway',
      'airlines',
      'hostel',
      'zostel',
      'trip',
      'vacation',
      'booking.com',
    ],
  },
];

const INCOME_RULES: IncomeCategoryRule[] = [
  {
    category: 'Salary & Stipend',
    keywords: [
      'salary',
      'stipend',
      'payroll',
      'internship',
      'wages',
      'monthly pay',
      'employer',
      'tcs',
      'infosys',
      'wipro',
      'accenture',
    ],
  },
  {
    category: 'Freelance & Allowance',
    keywords: [
      'freelance',
      'consulting',
      'project fee',
      'allowance',
      'pocket money',
      'parents',
      'father',
      'mother',
      'mom',
      'dad',
      'upwork',
      'fiverr',
      'client payment',
    ],
  },
  {
    category: 'Cashback & Refunds',
    keywords: [
      'cashback',
      'refund',
      'reversal',
      'reward',
      'rebate',
      'interest credit',
      'interest',
      'dividend',
    ],
  },
];

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function matchesKeyword(haystack: string, keyword: string): boolean {
  const escaped = escapeRegex(keyword.toLowerCase());
  const pattern = new RegExp(`(?:^|[^a-z0-9])${escaped}(?:$|[^a-z0-9])`, 'i');
  return pattern.test(haystack);
}

export interface CategorizationResult {
  category: TransactionCategory;
  matchedKeyword: string | null;
  confidence: 'high' | 'none';
}

export function categorizeTransaction(
  title: string,
  description = '',
  type: TransactionType = 'expense'
): CategorizationResult {
  const combined = `${title} ${description}`.trim().toLowerCase();

  if (!combined) {
    return {
      category: 'Uncategorized',
      matchedKeyword: null,
      confidence: 'none',
    };
  }

  if (type === 'income') {
    for (const rule of INCOME_RULES) {
      for (const keyword of rule.keywords) {
        if (matchesKeyword(combined, keyword)) {
          return {
            category: rule.category,
            matchedKeyword: keyword,
            confidence: 'high',
          };
        }
      }
    }
    return {
      category: 'Uncategorized',
      matchedKeyword: null,
      confidence: 'none',
    };
  }

  for (const rule of EXPENSE_RULES) {
    for (const keyword of rule.keywords) {
      if (matchesKeyword(combined, keyword)) {
        return {
          category: rule.category,
          matchedKeyword: keyword,
          confidence: 'high',
        };
      }
    }
  }

  return {
    category: 'Uncategorized',
    matchedKeyword: null,
    confidence: 'none',
  };
}
