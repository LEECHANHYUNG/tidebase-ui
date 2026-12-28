import Link from "next/link";
import { ToastTrial } from "./toast-trial";

export default function Page() {
  return (
    <>
      <h1>짧은 알림 시험</h1>
      <Link href="/toast?theme=dark">어두운 테마</Link>
      <Link href="/toast?tabs=no">아래쪽 탭 없이</Link>
      <ToastTrial />
      {Array.from({ length: 12 }, (_, index) => (
        <p key={String(index)}>{`내역 ${index + 1}`}</p>
      ))}
    </>
  );
}
