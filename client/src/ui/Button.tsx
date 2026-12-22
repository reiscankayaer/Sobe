import type { ButtonHTMLAttributes } from 'react';

const STYLES = {
  primary: 'bg-brass text-coal hover:bg-[#f09a28] active:bg-[#c47812]',
  steel: 'border border-fog/35 bg-steel/75 text-fog hover:bg-steel active:bg-coal',
  quiet: 'text-fog underline underline-offset-4 active:opacity-60',
};

interface Props extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: keyof typeof STYLES;
}

export function Button({ variant = 'primary', className = '', ...rest }: Props) {
  return (
    <button
      type="button"
      className={`min-h-11 px-5 text-xl font-bold tracking-wide uppercase disabled:opacity-45 ${STYLES[variant]} ${className}`}
      {...rest}
    />
  );
}
