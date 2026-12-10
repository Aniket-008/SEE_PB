import React from 'react';
import {
  Briefcase,
  Car,
  Film,
  GraduationCap,
  HeartPulse,
  HelpCircle,
  Plane,
  Receipt,
  RefreshCw,
  ShoppingBag,
  ShoppingBasket,
  Sparkles,
  Utensils,
  Wallet,
  Zap,
} from 'lucide-react';
import { TransactionCategory, TransactionType } from '../types/finance';

interface CategoryIconProps {
  category: TransactionCategory | 'Overall';
  type?: TransactionType;
  className?: string;
}

export const CategoryIcon: React.FC<CategoryIconProps> = ({
  category,
  type,
  className = 'h-4 w-4',
}) => {
  if (category === 'Overall') {
    return <Wallet className={className} />;
  }

  switch (category) {
    case 'Food & Dining':
      return <Utensils className={className} />;
    case 'Shopping':
      return <ShoppingBag className={className} />;
    case 'Transportation':
      return <Car className={className} />;
    case 'Bills & Utilities':
      return <Zap className={className} />;
    case 'Entertainment':
      return <Film className={className} />;
    case 'Education':
      return <GraduationCap className={className} />;
    case 'Healthcare':
      return <HeartPulse className={className} />;
    case 'Travel':
      return <Plane className={className} />;
    case 'Groceries':
      return <ShoppingBasket className={className} />;
    case 'Salary & Stipend':
      return <Briefcase className={className} />;
    case 'Freelance & Allowance':
      return <Sparkles className={className} />;
    case 'Cashback & Refunds':
      return <RefreshCw className={className} />;
    case 'Other Income':
      return <Wallet className={className} />;
    case 'Others':
      return <Receipt className={className} />;
    default:
      return type === 'income' ? (
        <Wallet className={className} />
      ) : (
        <HelpCircle className={className} />
      );
  }
};

export function getCategoryIconPalette(category: TransactionCategory | 'Overall'): {
  bg: string;
  text: string;
} {
  switch (category) {
    case 'Food & Dining':
      return { bg: 'bg-[#FFF3E0] dark:bg-[#3A2810]', text: 'text-[#FFA32A]' };
    case 'Shopping':
      return { bg: 'bg-[#E9F3FE] dark:bg-[#122A42]', text: 'text-[#3195F2]' };
    case 'Transportation':
      return { bg: 'bg-[#F1EBFC] dark:bg-[#271C3D]', text: 'text-[#8959D8]' };
    case 'Bills & Utilities':
      return { bg: 'bg-[#E4F7F0] dark:bg-[#11332A]', text: 'text-[#079B78]' };
    case 'Entertainment':
      return { bg: 'bg-[#FFF7DC] dark:bg-[#382D10]', text: 'text-[#E09E00]' };
    case 'Others':
      return { bg: 'bg-[#EEF2F5] dark:bg-[#1D2D34]', text: 'text-[#607080]' };
    case 'Salary & Stipend':
    case 'Freelance & Allowance':
    case 'Cashback & Refunds':
      return { bg: 'bg-[#E4F7F0] dark:bg-[#11332A]', text: 'text-[#049B70]' };
    case 'Other Income':
      return { bg: 'bg-[#E9F3FE] dark:bg-[#122A42]', text: 'text-[#3195F2]' };
    case 'Groceries':
      return { bg: 'bg-[#E8F8F1] dark:bg-[#11332A]', text: 'text-[#35B89A]' };
    case 'Healthcare':
      return { bg: 'bg-[#FDECEF] dark:bg-[#3A171C]', text: 'text-[#F04450]' };
    default:
      return { bg: 'bg-[#E8F8F1] dark:bg-[#11332A]', text: 'text-[#00866A]' };
  }
}
