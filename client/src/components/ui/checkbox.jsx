export function Checkbox({ label, className = '', ...props }) {
  return (
    <label className={`flex min-h-11 cursor-pointer items-center gap-3 text-[15px] ${className}`}>
      <input type="checkbox" className="m-0 size-5 accent-propolis" {...props} />
      {label}
    </label>
  );
}
