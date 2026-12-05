import "@testing-library/jest-dom/vitest";
import { cleanup } from "@testing-library/react";
import { afterEach, vi } from "vitest";

afterEach(() => {
  cleanup();
});

// Next.js strips "server-only" guards across "use server" RPC boundaries during build;
// mock it in Vitest so Client Components importing Server Actions can be tested in jsdom.
vi.mock("server-only", () => ({}));
