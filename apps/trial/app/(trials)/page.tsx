import Link from "next/link";
import { EdgeTrial, KeyboardTrial, ScrollTrial } from "./trials";

export default function Page() {
  return (
    <main>
      <h1>메뉴 시험: 모두</h1>
      <nav>
        <Link href="/edge">화면 끝</Link>
        <Link href="/scroll">스크롤 영역 안</Link>
        <Link href="/keyboard">입력창 옆</Link>
        <Link href="/button">버튼</Link>
        <Link href="/form">입력창</Link>
        <Link href="/amount">금액 입력창</Link>
        <Link href="/check">체크박스와 스위치</Link>
        <Link href="/choice">고르기</Link>
        <Link href="/list">목록</Link>
        <Link href="/menu">하위 메뉴와 고르는 항목</Link>
        <Link href="/dialog">대화상자</Link>
        <Link href="/tabs">탭</Link>
        <Link href="/toast">짧은 알림</Link>
        <Link href="/status">상태</Link>
        <Link href="/theme/server">테마: 서버 페이지</Link>
        <Link href="/theme/static">테마: 정적 페이지</Link>
      </nav>
      <ScrollTrial />
      <EdgeTrial />
      <div className="space" />
      <KeyboardTrial />
      <div className="space" />
    </main>
  );
}
