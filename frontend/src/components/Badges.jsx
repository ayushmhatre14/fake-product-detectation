export function ChainBadge({ chain }) {
  if (!chain) return null;
  const isEth = chain === "ethereum";
  return (
    <span
      className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold ${
        isEth
          ? "bg-indigo-100 text-indigo-800"
          : "bg-teal-100 text-teal-800"
      }`}
    >
      {isEth ? "Ethereum" : "Algorand"}
    </span>
  );
}

export function StatusBadge({ status }) {
  const styles = {
    Manufactured: "bg-blue-100 text-blue-800",
    InTransit: "bg-amber-100 text-amber-800",
    Retail: "bg-purple-100 text-purple-800",
    Sold: "bg-emerald-100 text-emerald-800",
  };
  return (
    <span
      className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold ${
        styles[status] || "bg-slate-100 text-slate-700"
      }`}
    >
      {status || "Unknown"}
    </span>
  );
}

export function VerdictBadge({ verdict }) {
  const config = {
    GENUINE: {
      bg: "bg-emerald-600 text-white",
      label: "GENUINE",
    },
    ALREADY_SOLD: {
      bg: "bg-amber-500 text-white",
      label: "ALREADY SOLD",
    },
    SUSPICIOUS: {
      bg: "bg-red-600 text-white",
      label: "SUSPICIOUS",
    },
    NOT_FOUND: {
      bg: "bg-slate-600 text-white",
      label: "NOT FOUND",
    },
  };
  const item = config[verdict] || config.NOT_FOUND;

  return (
    <span
      className={`inline-block rounded-lg px-5 py-2.5 text-xl font-bold tracking-wide shadow-sm ${item.bg}`}
    >
      {item.label}
    </span>
  );
}
