// @vitest-environment jsdom
import React from "react";
import { describe, it, expect } from "vitest";
import { render, fireEvent } from "@testing-library/react";
import { layout, valid, templates } from "./src/Versions";
import { seed, impact, kinds } from "./src/model";
import Projection from "./src/three/Projection";
describe("Twin", () => {
  it("rejects dangling edges and invalid coordinates", () => {
    expect(valid(seed)).toBe(true);
    expect(valid({ ...seed, edges: [["invalid", "demo-0"]] })).toBe(false);
    expect(
      valid({ items: [{ ...seed.items[0], x: Infinity }], edges: [] }),
    ).toBe(false);
  });
  it("keeps topology across auto layout", () => {
    expect(layout(seed).edges).toEqual(seed.edges);
    expect(layout(seed).items[0]).not.toEqual(seed.items[0]);
  });
  it("terminates on cycles", () =>
    expect(
      impact(
        { ...seed, edges: [...seed.edges, ["demo-4", "demo-2"]] },
        "demo-2",
      ).size,
    ).toBe(3));
  it("supports all template types", () =>
    expect(
      Object.values(templates)
        .flat()
        .every((t) => kinds.includes(t)),
    ).toBe(true));
  it("lets keyboard users inspect a resource on the fallback diagram", () => {
    let id = "";
    const ui = render(<Projection graph={seed} select={(i) => (id = i.id)} />);
    fireEvent.keyDown(ui.getAllByRole("button")[1], { key: "Enter" });
    expect(id).toBe("demo-1");
  });
});
