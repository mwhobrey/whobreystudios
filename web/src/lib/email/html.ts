/** Escape text that will be interpolated into HTML. */
export function escapeHtml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

export function emailLayout(content: string): string {
  return `<!DOCTYPE html>
<html>
<body style="margin:0;padding:0;background:#0a0a0f;font-family:system-ui,-apple-system,sans-serif;color:#e8e8ed;">
  <table width="100%" cellpadding="0" cellspacing="0" style="background:#0a0a0f;padding:32px 16px;">
    <tr><td align="center">
      <table width="100%" style="max-width:520px;background:#14141c;border:1px solid #2a2a36;border-radius:16px;padding:28px;">
        <tr><td>
          <p style="margin:0 0 8px;font-size:11px;letter-spacing:0.12em;text-transform:uppercase;color:#9ca3af;">Whobrey Studios</p>
          ${content}
          <p style="margin:24px 0 0;font-size:12px;color:#6b7280;line-height:1.5;">You received this because of activity on your Whobrey Studios portal.</p>
        </td></tr>
      </table>
    </td></tr>
  </table>
</body>
</html>`;
}
