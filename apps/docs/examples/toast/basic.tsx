"use client";

import { Button } from "@tidebase-ui/react";
import { showToast, Toast } from "@tidebase-ui/react/experimental";

export default function Basic() {
  return (
    <>
      <Button onClick={() => showToast({ title: "저장했어요" })}>저장</Button>
      <Toast />
    </>
  );
}
