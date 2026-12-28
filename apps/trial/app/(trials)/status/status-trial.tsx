"use client";

import {
  Banner,
  Button,
  Card,
  SegmentedControl,
  SegmentedControlItem,
  Skeleton,
  SkeletonGroup,
  TextField,
} from "@tidebase-ui/react";
import { type ReactNode, useEffect, useRef, useState } from "react";

/** Banners that appear after a press, in a form that must not be sent by closing them. */
export function SaveTrial() {
  const [result, setResult] = useState<"danger" | "success">();
  const [sent, setSent] = useState(0);
  return (
    <form
      className="form"
      onSubmit={(event) => {
        event.preventDefault();
        setSent(sent + 1);
      }}
    >
      {result && (
        <Banner key={result} tone={result} onOpenChange={() => setResult(undefined)}>
          {result === "danger" ? "저장하지 못했어요." : "저장했어요."}
        </Banner>
      )}
      <TextField aria-label="가게" />
      <div className="row">
        <Button size="small" onClick={() => setResult("danger")}>
          실패하기
        </Button>
        <Button size="small" variant="subtle" onClick={() => setResult("success")}>
          성공하기
        </Button>
      </div>
      <output aria-label="보낸 횟수">{sent}번</output>
    </form>
  );
}

/** Loads for three seconds in the browser. */
export function LoadTrial() {
  const [isLoading, setLoading] = useState(false);
  return (
    <div className="form">
      <Button
        size="small"
        variant="subtle"
        onClick={() => {
          setLoading(true);
          setTimeout(() => setLoading(false), 3000);
        }}
      >
        다시 불러오기
      </Button>
      {isLoading ? (
        <SkeletonGroup>
          <Card>
            <Skeleton />
            <Skeleton />
          </Card>
        </SkeletonGroup>
      ) : (
        <Card>
          새벽김밥
          <br />
          모퉁이책방
        </Card>
      )}
    </div>
  );
}

/** What is drawn before anybody can see it, and a banner next to radios that hear the arrows. */
export function HiddenTrial() {
  const [isOpen, setOpen] = useState(false);
  return (
    <div className="form">
      <details>
        <summary>접힌 안내</summary>
        <FoldedNews />
      </details>
      <Button size="small" variant="subtle" onClick={() => setOpen(true)}>
        대화상자 열기
      </Button>
      {isOpen && (
        <Dialog>
          <SkeletonGroup label="영수증 불러오는 중">
            <Skeleton />
          </SkeletonGroup>
          <Banner tone="success">영수증을 받았어요.</Banner>
          <Button size="small" onClick={() => setOpen(false)}>
            대화상자 닫기
          </Button>
        </Dialog>
      )}
      <form>
        <p>
          <label htmlFor="memo">메모</label> <input id="memo" />
        </p>
        <Banner>종류를 확인해 주세요.</Banner>
        <SegmentedControl aria-label="종류" name="kind" defaultValue="in">
          <SegmentedControlItem value="out">지출</SegmentedControlItem>
          <SegmentedControlItem value="in">수입</SegmentedControlItem>
        </SegmentedControl>
      </form>
    </div>
  );
}

/** Drawn in the browser only: what the server has sent is no news. */
function FoldedNews() {
  const [isThere, setThere] = useState(false);
  useEffect(() => setThere(true), []);
  return isThere && <Banner tone="success">접힌 곳의 새 소식이에요.</Banner>;
}

/** Opens in an effect, which is after everything in it has run its own. */
function Dialog({ children }: { children: ReactNode }) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const { current } = dialog;
    current?.showModal();
    return () => current?.close();
  }, []);
  return (
    <dialog ref={dialog} aria-label="영수증">
      <div className="form">{children}</div>
    </dialog>
  );
}
