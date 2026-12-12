// One labelled input with its error message. Shared by every form.
type Props = {
  label: string;
  name: string;
  type?: string;
  error?: string;
  required?: boolean;
  autoComplete?: string;
  maxLength?: number;
  multiline?: boolean;
};

const inputClass =
  "mt-1 w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 " +
  "shadow-sm outline-none focus:border-indigo-600 focus:ring-2 focus:ring-indigo-600/20";

export function FormField({
  label,
  name,
  type = "text",
  error,
  required,
  autoComplete,
  maxLength,
  multiline,
}: Props) {
  const errorId = `${name}-error`;
  const shared = {
    id: name,
    name,
    required,
    maxLength,
    "aria-invalid": error ? true : undefined,
    "aria-describedby": error ? errorId : undefined,
    className: inputClass,
  };
  return (
    <div>
      <label htmlFor={name} className="block text-sm font-medium text-slate-700">
        {label}
        {!required && <span className="font-normal text-slate-500"> (optional)</span>}
      </label>
      {multiline ? (
        <textarea rows={4} {...shared} />
      ) : (
        <input type={type} autoComplete={autoComplete} {...shared} />
      )}
      {error && (
        <p id={errorId} className="mt-1 text-sm text-red-700">
          {error}
        </p>
      )}
    </div>
  );
}

export const buttonClass =
  "inline-flex items-center justify-center rounded-md bg-indigo-600 px-4 py-2 text-sm font-semibold " +
  "text-white shadow-sm hover:bg-indigo-700 focus-visible:outline-2 focus-visible:outline-offset-2 " +
  "focus-visible:outline-indigo-600 disabled:cursor-not-allowed disabled:opacity-60";
