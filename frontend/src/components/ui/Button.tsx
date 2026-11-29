import type { ButtonHTMLAttributes } from 'react'

import { cn } from '@/utils/cn'

import { buttonStyles, type ButtonStyleProps } from './button.styles'

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & ButtonStyleProps

export function Button({ className, type = 'button', variant, size, ...props }: ButtonProps) {
  return (
    <button
      className={cn(buttonStyles({ variant, size }), className)}
      type={type}
      {...props}
    />
  )
}
