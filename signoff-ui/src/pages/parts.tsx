import type { ReactNode } from "react";

/** The head of a list screen: one figure, said as a sentence. */
export function PageHead({ count, words, lede }: { count: number; words: string; lede: string }) {
  return (
    <div className="pg-head">
      <h1 className="pg-head__title">
        <span className="pg-head__figure cs-num">{count}</span>{" "}
        <span className="pg-head__words">{words}</span>
      </h1>
      <p className="pg-head__lede">{lede}</p>
    </div>
  );
}

/** Says plainly what a screen does not do yet. */
export function Pending({ children }: { children: ReactNode }) {
  return <p className="pg-pending">{children}</p>;
}
