"use client";

import { Button, Field, TextField } from "@tidebase-ui/react";
import { showToast } from "@tidebase-ui/react/experimental";
import { useRef, useState } from "react";

const shops = ["모퉁이 식당", "새벽김밥", "모퉁이책방"];

export function ToastTrial() {
  const [left, setLeft] = useState(shops);
  const [pending, setPending] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null);

  function remove(shop: string) {
    setLeft((left) => left.filter((it) => it !== shop));
    showToast({
      title: "내역을 지웠어요",
      description: shop,
      action: {
        label: "되돌리기",
        onSelect: () => setLeft((left) => shops.filter((it) => it === shop || left.includes(it))),
      },
    });
  }

  async function save() {
    setPending(true);
    await new Promise((done) => setTimeout(done, 800));
    setPending(false);
    dialog.current?.close();
    showToast({ title: "저장했어요" });
  }

  return (
    <>
      <div className="row">
        <Button onClick={() => showToast({ title: "저장했어요" })}>저장</Button>
        <Button onClick={() => dialog.current?.showModal()}>대화상자 열기</Button>
      </div>
      <ul aria-label="내역">
        {left.map((shop) => (
          <li key={shop}>
            {shop}{" "}
            <Button size="small" variant="subtle" onClick={() => remove(shop)}>
              {`${shop} 지우기`}
            </Button>
          </li>
        ))}
      </ul>
      <Field
        label="메모"
        description="여기에 적는 동안 알림의 버튼을 눌러도 키보드가 내려가지 않는다."
      >
        <TextField
          onKeyDown={(event) => {
            if (event.key === "Enter") showToast({ title: "메모를 저장했어요" });
          }}
        />
      </Field>
      <dialog ref={dialog} aria-label="내역 고치기">
        <div className="form">
          <Field label="가게">
            <TextField />
          </Field>
          <Button variant="subtle" onClick={() => remove("새벽김밥")}>
            대화상자에서 지우기
          </Button>
          <Button pending={pending} onClick={save}>
            저장하고 닫기
          </Button>
          <Button variant="subtle" onClick={() => dialog.current?.close()}>
            그냥 닫기
          </Button>
        </div>
      </dialog>
    </>
  );
}
