import { get, type FieldErrors } from 'react-hook-form';

/** Inline error for any (nested) field path. */
export default function FieldError({ errors, name }: { errors: FieldErrors<any>; name: string }) {
  const message = get(errors, name)?.message;
  return message ? <p className="mt-1 text-sm text-red-600">{String(message)}</p> : null;
}
