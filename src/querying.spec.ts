import { parseDocument } from "htmlparser2";
import type { Element, Node } from "domhandler";
import { existsOne, findOne } from "./querying";

describe("querying", () => {
    describe("findOne", () => {
        it("searches deeply nested nodes without overflowing", () => {
            const nodes = parseDocument(
                `${"<div>".repeat(20_000)}<p></p>`
            ).children;
            expect(findOne(() => false, nodes)).toBeNull();
            let visited = 0;
            const found = findOne((node) => {
                visited++;
                return node.name === "p";
            }, nodes);
            expect(found).toBeTruthy();
            expect(found?.name).toBe("p");
            expect(visited).toBe(20_001);
        });

        it("should find elements", () => {
            const nodes = parseDocument(
                "<div><a></a><b><i id='first'></i></b><i id='second'></i></div>"
            ).children;
            const found = findOne((element) => element.name === "i", nodes);
            expect(found?.attribs.id).toBe("first");
        });

        it("should only search the given nodes without recursion", () => {
            const nodes = parseDocument("<div><p></p></div><p></p>").children;
            expect(
                findOne((element) => element.name === "p", nodes, false)
            ).toBe(nodes[1]);
            expect(
                findOne(
                    (element) => element.name === "p",
                    nodes.slice(0, 1),
                    false
                )
            ).toBeNull();
        });

        it("visits a sibling that the callback appends", () => {
            const nodes = parseDocument("<div><a></a></div>").children;
            const [appended] = parseDocument("<b></b>").children;
            const parent = nodes[0] as Element;
            const found = findOne((element) => {
                if (element.name === "a") parent.children.push(appended);
                return element.name === "b";
            }, nodes);
            expect(found).toBe(appended);
        });

        it("reads each child list once", () => {
            for (const depth of [1, 300]) {
                const nodes = parseDocument(
                    `${"<div>".repeat(depth)}<p></p>`
                ).children;
                let parent = nodes[0] as Element;
                while ((parent.children[0] as Element).name === "div") {
                    parent = parent.children[0] as Element;
                }
                const { children } = parent;
                let reads = 0;
                Object.defineProperty(parent, "children", {
                    get: () => {
                        reads++;
                        return children;
                    },
                });
                expect(
                    findOne((element) => element.name === "p", nodes)
                ).toBe(children[0]);
                expect(reads).toBe(1);
            }
        });
    });

    describe("existsOne", () => {
        it("searches deeply nested nodes without overflowing", () => {
            const nodes = parseDocument(
                `${"<div>".repeat(20_000)}<p></p>`
            ).children;
            expect(existsOne(() => false, nodes)).toBe(false);
            let visited = 0;
            const isFound = existsOne((node) => {
                visited++;
                return node.name === "p";
            }, nodes);
            expect(isFound).toBeTruthy();
            expect(visited).toBe(20_001);
        });

        it("reads each child list once", () => {
            for (const depth of [1, 300]) {
                const nodes = parseDocument(
                    `${"<div>".repeat(depth)}<p></p>`
                ).children;
                let parent = nodes[0] as Element;
                while ((parent.children[0] as Element).name === "div") {
                    parent = parent.children[0] as Element;
                }
                const { children } = parent;
                let reads = 0;
                Object.defineProperty(parent, "children", {
                    get: () => {
                        reads++;
                        return children;
                    },
                });
                expect(
                    existsOne((element) => element.name === "p", nodes)
                ).toBe(true);
                expect(reads).toBe(1);
            }
        });

        it("visits a sibling that the callback appends", () => {
            const nodes = parseDocument("<a></a>").children;
            const [appended] = parseDocument("<b></b>").children;
            const isFound = existsOne((element) => {
                if (element.name === "a") nodes.push(appended);
                return element.name === "b";
            }, nodes);
            expect(isFound).toBe(true);
        });

        it("throws on a hole before a match", () => {
            const [match] = parseDocument("<b></b>").children;
            const nodes: Node[] = [];
            nodes[1] = match;
            expect(() => existsOne(() => true, nodes)).toThrow(TypeError);
        });

        it("should find elements", () => {
            const nodes = parseDocument("<div><p><b></b></p></div>").children;
            expect(existsOne((element) => element.name === "b", nodes)).toBe(
                true
            );
            expect(existsOne((element) => element.name === "i", nodes)).toBe(
                false
            );
        });
    });
});
