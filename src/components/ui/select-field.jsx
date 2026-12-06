import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { cn } from '@/lib/utils';

const EMPTY = '__empty';

/**
 * Styled select for the admin editors. Keeps the plain string value / onChange
 * contract of a native <select>, including the empty-string option.
 */
export default function SelectField({
  value,
  onChange,
  options,
  placeholder = 'Choose',
  className,
  disabled,
  id,
  'aria-label': ariaLabel,
}) {
  const current = value === '' || value == null ? EMPTY : String(value);

  return (
    <Select
      value={current}
      onValueChange={(next) => onChange(next === EMPTY ? '' : next)}
      disabled={disabled}
    >
      <SelectTrigger
        id={id}
        aria-label={ariaLabel}
        className={cn(
          'h-9 w-full rounded-lg border-input bg-background px-2.5 font-heading text-[12px]',
          className
        )}
      >
        <SelectValue placeholder={placeholder} />
      </SelectTrigger>
      <SelectContent>
        {options.map((option) => (
          <SelectItem
            key={String(option.value)}
            value={option.value === '' ? EMPTY : String(option.value)}
          >
            {option.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}