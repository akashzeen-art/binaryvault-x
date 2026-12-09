const INJECTED_ATTR = 'data-portal-injected';

/** Extract and re-create every <script> so the browser actually executes it */
const injectScripts = (html: string, target: HTMLElement) => {
  // Use a regex to pull every <script ...>...</script> block out
  const scriptRe = /<script([^>]*)>([\s\S]*?)<\/script>/gi;
  let match: RegExpExecArray | null;

  while ((match = scriptRe.exec(html)) !== null) {
    const attrs = match[1];
    const body  = match[2];
    const s = document.createElement('script');

    // Copy src / async / type attributes
    const srcMatch = attrs.match(/src=["']([^"']+)["']/i);
    if (srcMatch) {
      s.src   = srcMatch[1];
      s.async = true;
    } else if (body.trim()) {
      s.textContent = body;
    }

    target.appendChild(s);
  }
};

/** Inject non-script nodes (noscript, meta, link, comments) via innerHTML on a wrapper */
const injectNonScriptNodes = (html: string, target: HTMLElement) => {
  // Strip <script> blocks — they are handled separately
  const withoutScripts = html.replace(/<script[\s\S]*?<\/script>/gi, '');
  if (!withoutScripts.trim()) return;

  const wrapper = document.createElement('div');
  wrapper.innerHTML = withoutScripts;
  while (wrapper.firstChild) {
    target.appendChild(wrapper.firstChild);
  }
};

export const injectPortalTags = (
  portalId: string | number,
  headTag?: string | null,
  bodyTag?: string | null,
) => {
  if (typeof document === 'undefined') return;

  const marker = String(portalId);
  // Dedupe — never inject the same portal twice
  if (document.querySelector(`[${INJECTED_ATTR}="${marker}"]`)) return;

  const sentinel = document.createElement('meta');
  sentinel.setAttribute(INJECTED_ATTR, marker);
  document.head.appendChild(sentinel);

  if (headTag?.trim()) {
    injectNonScriptNodes(headTag, document.head);
    injectScripts(headTag, document.head);
  }

  if (bodyTag?.trim()) {
    injectNonScriptNodes(bodyTag, document.body);
    injectScripts(bodyTag, document.body);
  }
};
