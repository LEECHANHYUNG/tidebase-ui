"use client";

import { Banner, Button, Card, Skeleton, SkeletonGroup, TextField } from "@tidebase-ui/react";
import { useState } from "react";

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
