import {
  Card,
  CardTitle,
  ListItem,
  ListItemGroup,
  ProgressBar,
  Skeleton,
  SkeletonGroup,
} from "@tidebase-ui/react";
import { categories, categoryIds, type Month } from "./sample-data";
import { Screen } from "./screen";
import screenStyles from "./screen.module.css";
import styles from "./summary.module.css";
import { add, daysIn, toPercents } from "./sums";
import { type Texts, writeWon } from "./texts";

export interface SummaryProps {
  texts: Texts;
  today: Date;
  /** Without it the amounts are still loading. */
  month?: Month | undefined;
}

/** How much of the budget is spent this month, and on what. */
export function Summary({ texts, today, month }: SummaryProps) {
  const Cards = month ? "div" : SkeletonGroup;
  return (
    <Screen texts={texts} title={texts.summary.month(today)} current="summary">
      <Cards className={screenStyles.cards}>
        <Spent texts={texts} today={today} month={month} />
        <Shares texts={texts} month={month} />
      </Cards>
    </Screen>
  );
}

function Spent({ texts, today, month }: SummaryProps) {
  const [before, after] = texts.won;
  // Today can still be spent on.
  const days = daysIn(today) - today.getDate() + 1;
  const sums = month && toSums(month);
  return (
    <Card>
      <div className={styles.spent}>
        <CardTitle className={styles.spentTitle}>{texts.summary.spent}</CardTitle>
        <p className={styles.total}>
          {sums ? (
            <>
              <span className={styles.won}>{before}</span>
              {sums.spent.toLocaleString("en")}
              <span className={styles.won}>{after}</span>
            </>
          ) : (
            <Skeleton className={styles.wide} />
          )}
        </p>
        {sums ? (
          <ProgressBar
            kind="meter"
            aria-label={texts.summary.budgetUsed}
            value={sums.spent}
            max={sums.budget}
          />
        ) : (
          <Skeleton variant="box" className={styles.barLoading} />
        )}
        <DayScale texts={texts} today={today} />
        <dl className={styles.budget}>
          <div>
            <dt>{texts.summary.left}</dt>
            <dd>{sums ? writeWon(Math.max(sums.left, 0), texts) : <Skeleton />}</dd>
          </div>
          <div>
            <dt>{texts.summary.budget}</dt>
            <dd>{sums ? writeWon(sums.budget, texts) : <Skeleton />}</dd>
          </div>
        </dl>
        <p className={styles.perDay}>
          {sums ? (
            sayRest(sums, days, texts)
          ) : (
            <>
              <Skeleton className={styles.narrow} />
              <Skeleton className={styles.wide} />
            </>
          )}
        </p>
      </div>
    </Card>
  );
}

/** `left` is below 0 when more than the budget is spent. */
function toSums({ budget, spent: byCategory }: Month) {
  const spent = add(Object.values(byCategory));
  return { budget, spent, left: budget - spent };
}

/** What is left is for `days` days, and rounded down, or else it would not last. */
function sayRest({ left }: ReturnType<typeof toSums>, days: number, texts: Texts) {
  if (left < 0) return texts.summary.overspent(writeWon(-left, texts));
  return texts.summary.perDay(days, writeWon(Math.floor(left / days), texts));
}

/** Where the bar above would be on some days, if every day cost the same. */
function DayScale({ texts, today }: Pick<SummaryProps, "texts" | "today">) {
  return (
    // Only for the eye: without the bar the days say nothing.
    <div className={styles.days} aria-hidden="true">
      {[7, 14, 21].map((day) => (
        <span key={day} style={{ insetInlineEnd: `${100 - (day / daysIn(today)) * 100}%` }}>
          {texts.summary.day(new Date(today.getFullYear(), today.getMonth(), day))}
        </span>
      ))}
    </div>
  );
}

function Shares({ texts, month }: Omit<SummaryProps, "today">) {
  return (
    <Card>
      <CardTitle>{texts.summary.shares}</CardTitle>
      {month ? <LoadedShares texts={texts} month={month} /> : <LoadingShares />}
    </Card>
  );
}

function LoadedShares({ texts, month }: { texts: Texts; month: Month }) {
  const percents = toPercents(categoryIds.map((id) => month.spent[id]));
  return (
    <>
      {/* The list below says the same in words. Without expenses there is nothing to draw. */}
      {percents.some((it) => it > 0) && (
        <div className={styles.shares} aria-hidden="true">
          {categoryIds.map((id) => (
            <span
              key={id}
              style={{
                flexGrow: month.spent[id],
                background: `var(--tide-color-category-${categories[id].color})`,
              }}
            />
          ))}
        </div>
      )}
      <ListItemGroup className={styles.list} aria-label={texts.summary.shares}>
        {categoryIds.map((id, index) => (
          <ListItem
            key={id}
            startIcon={categories[id].icon}
            category={categories[id].color}
            amount={month.spent[id]}
            amountSign="none"
          >
            {texts.categories[id]} <span className={styles.percent}>{percents[index]}%</span>
          </ListItem>
        ))}
      </ListItemGroup>
    </>
  );
}

function LoadingShares() {
  return (
    <>
      <Skeleton variant="box" className={styles.sharesLoading} />
      {/* Real rows, so that they are as high as those that come. */}
      <ListItemGroup className={styles.list} aria-hidden="true">
        {categoryIds.map((id) => (
          <ListItem key={id}>
            <span className={styles.rowLoading}>
              <Skeleton variant="box" className={styles.circleLoading} />
              <Skeleton className={styles.nameLoading} />
              <Skeleton className={styles.amountLoading} />
            </span>
          </ListItem>
        ))}
      </ListItemGroup>
    </>
  );
}
