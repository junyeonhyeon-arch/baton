// 글을 클립보드에 복사. 클립보드 권한이 없는 브라우저에서는 숨긴 글상자를 선택해 예전 방식으로 한 번 더 시도합니다.
export async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    const box = document.createElement("textarea");
    box.value = text;
    box.setAttribute("readonly", "");
    box.style.position = "fixed";
    box.style.opacity = "0";
    document.body.appendChild(box);
    box.select();
    const ok = document.execCommand?.("copy") ?? false;
    box.remove();
    return ok;
  }
}
