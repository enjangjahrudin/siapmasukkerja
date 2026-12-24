import html2pdf from 'html2pdf.js';

export interface IsolatedPdfExportOptions {
  html: string;
  filename: string;
  widthPx: number;
  minHeightPx?: number;
  orientation: 'portrait' | 'landscape';
  rootClassName: string;
}

/**
 * Safely rewrite standalone CSS `body` selectors to a scoped root class without
 * corrupting hyphenated class names like `.sb-body`, `.body-split`, or `.body-pad`.
 */
function scopeBodyCssSelectors(cssText: string, rootClassName: string): string {
  return (cssText || '').replace(/(^|[\s,}])body(?=[\s,{:])/gm, `$1.${rootClassName}`);
}

async function waitForFontsAndImages(root: HTMLElement, timeoutMs = 2500): Promise<void> {
  const fontPromise =
    typeof document !== 'undefined' && (document as any).fonts?.ready
      ? (document as any).fonts.ready.catch(() => undefined)
      : Promise.resolve();

  const imgs = Array.from(root.querySelectorAll('img'));
  const imgPromises = imgs.map((img) => {
    if (img.complete) return Promise.resolve();
    return new Promise<void>((resolve) => {
      const done = () => resolve();
      img.addEventListener('load', done, { once: true });
      img.addEventListener('error', done, { once: true });
    });
  });

  await Promise.race([
    Promise.all([fontPromise, ...imgPromises]),
    new Promise<void>((resolve) => window.setTimeout(resolve, timeoutMs)),
  ]);
}

/**
 * Render standalone HTML documents (CV / Certificates) to PDF in complete isolation
 * from the host app's Tailwind Preflight & Dark Mode stylesheets so the exported
 * PDF matches the `<iframe srcDoc>` preview 1:1.
 */
export async function exportIsolatedHtmlToPdf(opts: IsolatedPdfExportOptions): Promise<void> {
  const { html, filename, widthPx, minHeightPx, orientation, rootClassName } = opts;

  const parser = new DOMParser();
  const parsedDoc = parser.parseFromString(html, 'text/html');

  const wrapper = document.createElement('div');
  wrapper.style.position = 'fixed';
  wrapper.style.left = '-9999px';
  wrapper.style.top = '0';
  wrapper.style.width = `${widthPx}px`;
  wrapper.style.background = '#ffffff';
  wrapper.style.color = '#0f172a';
  wrapper.style.zIndex = '-1';
  wrapper.style.overflow = 'visible';

  const rootBody = document.createElement('div');
  rootBody.className = rootClassName;
  rootBody.innerHTML = parsedDoc.body.innerHTML;

  // Scope base browser defaults to avoid losing list bullets/borders if captured inside host DOM
  const baseStyle = document.createElement('style');
  baseStyle.setAttribute('data-isolated-pdf-style', '1');
  baseStyle.textContent = `
    .${rootClassName}, .${rootClassName} * { box-sizing: border-box; }
    .${rootClassName} { margin: 0 !important; width: ${widthPx}px; background: #ffffff; color: #0f172a; }
    .${rootClassName} ul { list-style-type: disc; }
    .${rootClassName} ol { list-style-type: decimal; }
    .${rootClassName} li { display: list-item; }
    .${rootClassName} img { max-width: none; }
  `;
  rootBody.prepend(baseStyle);

  const styleTags = Array.from(parsedDoc.head.querySelectorAll('style'));
  for (const st of styleTags) {
    const clone = document.createElement('style');
    clone.setAttribute('data-isolated-pdf-style', '1');
    clone.textContent = scopeBodyCssSelectors(st.textContent || '', rootClassName);
    rootBody.prepend(clone);
  }

  // Ensure root styles override base defaults when prepended in order (move cloned doc styles after baseStyle)
  const docStyles = Array.from(rootBody.querySelectorAll('style[data-isolated-pdf-style="1"]')).filter(
    (el) => el !== baseStyle
  );
  docStyles.forEach((st) => baseStyle.after(st));

  wrapper.appendChild(rootBody);
  document.body.appendChild(wrapper);

  try {
    await waitForFontsAndImages(rootBody);

    await (html2pdf as any)()
      .set({
        margin: [0, 0, 0, 0],
        filename,
        image: { type: 'jpeg', quality: 0.98 },
        html2canvas: {
          scale: 2,
          useCORS: true,
          backgroundColor: '#ffffff',
          scrollX: 0,
          scrollY: 0,
          x: 0,
          y: 0,
          width: widthPx,
          windowWidth: widthPx,
          onclone: (clonedDoc: Document) => {
            // Strip host stylesheets (Tailwind Preflight, Dark Mode rules) inside the clone only
            const headNodes = Array.from(clonedDoc.head.querySelectorAll('style, link[rel="stylesheet"]'));
            for (const node of headNodes) {
              if (node.getAttribute('data-isolated-pdf-style') === '1') continue;
              if (node.tagName === 'LINK') {
                const href = node.getAttribute('href') || '';
                if (href.includes('fonts.googleapis.com')) continue;
              }
              node.remove();
            }

            // Reset cloned html & body so no scrollbars, margins, or host dark backgrounds interfere
            clonedDoc.documentElement.style.margin = '0';
            clonedDoc.documentElement.style.padding = '0';
            clonedDoc.documentElement.style.background = '#ffffff';

            clonedDoc.body.style.margin = '0';
            clonedDoc.body.style.padding = '0';
            clonedDoc.body.style.background = '#ffffff';
            clonedDoc.body.style.color = '#0f172a';
            clonedDoc.body.style.overflow = 'visible';

            // Neutralize html2pdf overlay & container positioning/clipping so top/left borders never clip
            const overlay = clonedDoc.querySelector('.html2pdf__overlay') as HTMLElement | null;
            if (overlay) {
              overlay.style.position = 'absolute';
              overlay.style.top = '0';
              overlay.style.left = '0';
              overlay.style.right = 'auto';
              overlay.style.bottom = 'auto';
              overlay.style.width = `${widthPx}px`;
              overlay.style.height = 'auto';
              overlay.style.overflow = 'visible';
              overlay.style.opacity = '1';
              overlay.style.background = '#ffffff';
            }

            const container = clonedDoc.querySelector('.html2pdf__container') as HTMLElement | null;
            if (container) {
              container.style.position = 'relative';
              container.style.top = '0';
              container.style.left = '0';
              container.style.right = 'auto';
              container.style.width = `${widthPx}px`;
              container.style.margin = '0';
              container.style.padding = '0';
              container.style.background = '#ffffff';
              container.style.overflow = 'visible';
            }

            const clonedRoot = clonedDoc.querySelector(`.${rootClassName}`) as HTMLElement | null;
            if (clonedRoot) {
              clonedRoot.style.width = `${widthPx}px`;
              clonedRoot.style.margin = '0';
              if (minHeightPx) {
                clonedRoot.style.minHeight = `${minHeightPx}px`;
              }
            }

            // Compensate html2canvas's known Plus Jakarta Sans downward baseline shift inside pill badges
            // (applied strictly inside the PDF render clone so browser Preview & Vector Print stay native)
            const h2cFixStyle = clonedDoc.createElement('style');
            h2cFixStyle.setAttribute('data-isolated-pdf-style', '1');
            h2cFixStyle.textContent = `
              .cert-pdf-root .kicker { display: inline-block !important; line-height: 1 !important; padding-top: 2px !important; padding-bottom: 12px !important; }
              .cert-pdf-root .role-highlight { display: inline-block !important; line-height: 1 !important; padding-top: 2px !important; padding-bottom: 14px !important; }
              .cv-pdf-root .sk-pill { display: inline-block !important; line-height: 1 !important; padding-top: 1px !important; padding-bottom: 5px !important; }
              .cv-pdf-root .year-pill { line-height: 1 !important; padding-top: 2px !important; padding-bottom: 8px !important; }
              .cv-pdf-root .pill-head { line-height: 1 !important; padding-top: 2px !important; padding-bottom: 9px !important; }
              .cv-pdf-root .split-accent-pill { line-height: 1 !important; padding-top: 1px !important; padding-bottom: 7px !important; }
            `;
            clonedDoc.head.appendChild(h2cFixStyle);
          },
        },
        jsPDF: { unit: 'mm', format: 'a4', orientation },
      })
      .from(rootBody)
      .save();
  } finally {
    if (document.body.contains(wrapper)) {
      document.body.removeChild(wrapper);
    }
  }
}
