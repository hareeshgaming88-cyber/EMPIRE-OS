// File: core/browser/browser_agent.ts
/**
 * Empire OS // Action Layer: Autonomous Headless Browser Agent
 * 
 * Powered by Playwright Chromium. Provides production-grade web automation,
 * DOM inspection, screenshot capture, form submission, and safe-browsing SSRF defense.
 */

type Browser = any;
type BrowserContext = any;
type Page = any;
import path from "path";
import fs from "fs";

export interface BrowserActionParams {
  action: "navigate" | "click" | "type" | "scroll" | "extract" | "screenshot" | "inspect_dom" | "submit";
  url?: string;
  selector?: string;
  text?: string;
  scrollDeltaY?: number;
}

export interface BrowserActionResult {
  success: boolean;
  action: string;
  currentUrl: string;
  title?: string;
  extractedText?: string;
  screenshotBase64?: string;
  domSummary?: { tagName: string; text: string; selector?: string }[];
  durationMs: number;
  error?: string;
}

export class BrowserAgent {
  private static instance: BrowserAgent;
  private browser: Browser | null = null;
  private context: BrowserContext | null = null;
  private activePage: Page | null = null;
  private isInitializing: boolean = false;
  private screenshotsDir: string;

  // Safe browsing SSRF blocklist (Cloud metadata services & dangerous IP intervals)
  private blockedHostPatterns: RegExp[] = [
    /^169\.254\.169\.254$/, // AWS / GCP / Azure metadata service
    /^metadata\.google\.internal$/,
    /^100\.100\.100\.200$/, // Alibaba metadata
    /^0\.0\.0\.0$/,
  ];

  private constructor() {
    this.screenshotsDir = path.resolve(process.cwd(), "sandbox", "screenshots");
    if (!fs.existsSync(this.screenshotsDir)) {
      fs.mkdirSync(this.screenshotsDir, { recursive: true });
    }
  }

  public static getInstance(): BrowserAgent {
    if (!BrowserAgent.instance) {
      BrowserAgent.instance = new BrowserAgent();
    }
    return BrowserAgent.instance;
  }

  private async ensureBrowser(): Promise<Page> {
    if (this.activePage && !this.activePage.isClosed()) {
      return this.activePage;
    }

    if (!this.browser) {
      this.isInitializing = true;
      try {
        const pwPkg = "playwright";
        const { chromium } = await import(/* @vite-ignore */ pwPkg);
        this.browser = await chromium.launch({
          headless: true,
          args: [
            "--no-sandbox",
            "--disable-setuid-sandbox",
            "--disable-dev-shm-usage",
            "--disable-accelerated-2d-canvas",
            "--no-first-run",
            "--no-zygote",
            "--single-process",
            "--disable-gpu",
          ],
        });

        this.context = await this.browser.newContext({
          viewport: { width: 1280, height: 720 },
          userAgent: "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Safari/537.36 EmpireOS/3.0",
        });

        this.activePage = await this.context.newPage();
        this.activePage.setDefaultTimeout(15000);
      } finally {
        this.isInitializing = false;
      }
    } else if (!this.activePage || this.activePage.isClosed()) {
      if (!this.context) {
        this.context = await this.browser.newContext();
      }
      this.activePage = await this.context.newPage();
    }

    return this.activePage;
  }

  /**
   * Safe-browsing gate: Blocks SSRF access to internal cloud metadata
   */
  public isUrlSafe(urlStr: string): boolean {
    try {
      const parsed = new URL(urlStr);
      if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
        return false;
      }

      for (const pattern of this.blockedHostPatterns) {
        if (pattern.test(parsed.hostname)) {
          return false;
        }
      }
      return true;
    } catch {
      return false;
    }
  }

  /**
   * Executes autonomous browser actions
   */
  public async executeAction(params: BrowserActionParams): Promise<BrowserActionResult> {
    const startTime = Date.now();
    try {
      const page = await this.ensureBrowser();

      switch (params.action) {
        case "navigate": {
          if (!params.url) throw new Error("URL is required for 'navigate'");
          if (!this.isUrlSafe(params.url)) {
            throw new Error(`SSRF Prevention: Target URL '${params.url}' violates safe browsing policies.`);
          }

          await page.goto(params.url, { waitUntil: "domcontentloaded", timeout: 15000 });
          const title = await page.title();
          return {
            success: true,
            action: "navigate",
            currentUrl: page.url(),
            title,
            durationMs: Date.now() - startTime,
          };
        }

        case "click": {
          if (!params.selector) throw new Error("Selector is required for 'click'");
          await page.click(params.selector, { timeout: 8000 });
          return {
            success: true,
            action: "click",
            currentUrl: page.url(),
            durationMs: Date.now() - startTime,
          };
        }

        case "type": {
          if (!params.selector || params.text === undefined) {
            throw new Error("Selector and text are required for 'type'");
          }
          await page.fill(params.selector, params.text);
          return {
            success: true,
            action: "type",
            currentUrl: page.url(),
            durationMs: Date.now() - startTime,
          };
        }

        case "scroll": {
          const deltaY = params.scrollDeltaY || 400;
          await page.evaluate((y) => window.scrollBy(0, y), deltaY);
          return {
            success: true,
            action: "scroll",
            currentUrl: page.url(),
            durationMs: Date.now() - startTime,
          };
        }

        case "extract": {
          let extractedText = "";
          if (params.selector) {
            extractedText = await page.innerText(params.selector);
          } else {
            extractedText = await page.innerText("body");
          }
          return {
            success: true,
            action: "extract",
            currentUrl: page.url(),
            extractedText: extractedText.slice(0, 10000), // bounded memory cap
            durationMs: Date.now() - startTime,
          };
        }

        case "screenshot": {
          const fileName = `screenshot-${Date.now()}.png`;
          const filePath = path.join(this.screenshotsDir, fileName);
          const buffer = await page.screenshot({ path: filePath, fullPage: false });
          return {
            success: true,
            action: "screenshot",
            currentUrl: page.url(),
            screenshotBase64: buffer.toString("base64"),
            durationMs: Date.now() - startTime,
          };
        }

        case "inspect_dom": {
          const domSummary = await page.evaluate(() => {
            const elements = Array.from(document.querySelectorAll("h1, h2, h3, a, button, input"));
            return elements.slice(0, 50).map((el) => ({
              tagName: el.tagName.toLowerCase(),
              text: (el.textContent || (el as HTMLInputElement).value || "").trim().slice(0, 80),
              selector: el.id ? `#${el.id}` : el.className ? `.${el.className.split(" ")[0]}` : undefined,
            }));
          });
          return {
            success: true,
            action: "inspect_dom",
            currentUrl: page.url(),
            domSummary,
            durationMs: Date.now() - startTime,
          };
        }

        case "submit": {
          if (params.selector) {
            await page.$eval(params.selector, (form: any) => form.submit());
          } else {
            await page.keyboard.press("Enter");
          }
          return {
            success: true,
            action: "submit",
            currentUrl: page.url(),
            durationMs: Date.now() - startTime,
          };
        }

        default:
          throw new Error(`Unsupported browser action '${(params as any).action}'`);
      }
    } catch (err: any) {
      return {
        success: false,
        action: params.action,
        currentUrl: this.activePage ? this.activePage.url() : "about:blank",
        error: err.message || String(err),
        durationMs: Date.now() - startTime,
      };
    }
  }

  public async close(): Promise<void> {
    if (this.context) {
      await this.context.close().catch(() => {});
      this.context = null;
    }
    if (this.browser) {
      await this.browser.close().catch(() => {});
      this.browser = null;
    }
    this.activePage = null;
  }
}

export const browserAgent = BrowserAgent.getInstance();
