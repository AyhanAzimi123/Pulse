import {
  ArrowLeftRight,
  Car,
  Clapperboard,
  HeartPulse,
  ReceiptText,
  ShoppingBag,
  Tag,
  Utensils,
  Wallet,
} from 'lucide-react';
import { Category } from '../pulse/types';

interface CategoryGlyphProps {
  iconKey: Category['iconKey'];
  className?: string;
}

export function CategoryGlyph({ iconKey, className = '' }: CategoryGlyphProps) {
  const shared = {
    size: 20,
    strokeWidth: 1.75,
    className: `shrink-0 text-[var(--on-surface-variant)] ${className}`,
    'aria-hidden': true as const,
  };

  switch (iconKey) {
    case 'food':
      return <Utensils {...shared} />;
    case 'transport':
      return <Car {...shared} />;
    case 'shopping':
      return <ShoppingBag {...shared} />;
    case 'bills':
      return <ReceiptText {...shared} />;
    case 'health':
      return <HeartPulse {...shared} />;
    case 'entertainment':
      return <Clapperboard {...shared} />;
    case 'salary':
      return <Wallet {...shared} />;
    case 'transfer':
      return <ArrowLeftRight {...shared} />;
    default:
      return <Tag {...shared} />;
  }
}
