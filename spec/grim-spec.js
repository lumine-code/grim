const assert = require("node:assert/strict");
const { afterEach, beforeEach, describe, it } = require("node:test");
const grim = require("../src/grim");
const Deprecation = require("../src/deprecation");

describe("Grim", function () {
  beforeEach(function () {
    assert.equal(grim.includeDeprecatedAPIs, true);
  });

  afterEach(function () {
    grim.clearDeprecations();
  });

  describe("a deprecated constructor method", function () {
    it("logs a warning", function () {
      class Cow {
        constructor() {
          grim.deprecate("Use new Goat instead.");
        }
      }

      new Cow();

      assert.equal(grim.getDeprecations().length, 1);
      const deprecation = grim.getDeprecations()[0];
      assert.notEqual(deprecation, undefined);
      assert.equal(deprecation.getMessage(), "Use new Goat instead.");
      assert.equal(deprecation.getCallCount(), 1);
      assert.equal(deprecation.getStacks().length, 1);
      assert.equal(deprecation.getStackCount(), 1);
    });
  });

  describe("a deprecated class method", function () {
    it("logs a warning", function () {
      class Cow {
        static moo() {
          grim.deprecate("Use Cow.say instead.");
        }
      }

      Cow.moo();

      assert.equal(grim.getDeprecations().length, 1);
      const deprecation = grim.getDeprecations()[0];
      assert.notEqual(deprecation, undefined);
      assert.equal(deprecation.getMessage(), "Use Cow.say instead.");
      assert.equal(deprecation.getCallCount(), 1);
      assert.equal(deprecation.getStacks().length, 1);
      assert.equal(deprecation.getStackCount(), 1);
    });
  });

  describe("a deprecated class instance method", function () {
    it("logs a warning", function () {
      class Cow {
        moo() {
          grim.deprecate("Use Cow::say instead.");
        }
      }

      new Cow().moo();

      assert.equal(grim.getDeprecations().length, 1);
      const deprecation = grim.getDeprecations()[0];
      assert.notEqual(deprecation, undefined);
      assert.equal(deprecation.getMessage(), "Use Cow::say instead.");
      assert.equal(deprecation.getCallCount(), 1);
      assert.equal(deprecation.getStacks().length, 1);
    });
  });

  describe("a deprecated function", function () {
    it("logs a warning", function () {
      const suchFunction = () => grim.deprecate("Use soWow instead.");
      suchFunction();

      assert.equal(grim.getDeprecations().length, 1);
      const deprecation = grim.getDeprecations()[0];
      assert.notEqual(deprecation, undefined);
      assert.equal(deprecation.getMessage(), "Use soWow instead.");
      assert.equal(deprecation.getCallCount(), 1);
      assert.equal(deprecation.getStacks().length, 1);
    });

    it("gracefully handles async invocations", function (_t, done) {
      const suchFunction = () => grim.deprecate("Use soWow instead.");

      setTimeout(function () {
        try {
          suchFunction();
          const deprecation = grim.getDeprecations()[0];
          assert.equal(deprecation.getLocationFromCallsite(), "unknown");
        } catch (error) {
          done(error);
          return;
        }
        done();
      }, 0);
    });
  });

  describe("when a deprecated function is called more than once", function () {
    it("increments the count and appends the new stack trace", function () {
      const suchFunction = () => grim.deprecate("Use soWow instead.");

      suchFunction();
      assert.equal(grim.getDeprecations().length, 1);
      let deprecation = grim.getDeprecations()[0];
      assert.equal(deprecation.getCallCount(), 1);
      assert.equal(deprecation.getStacks().length, 1);

      suchFunction();
      assert.equal(grim.getDeprecations().length, 1);
      deprecation = grim.getDeprecations()[0];
      assert.equal(deprecation.getCallCount(), 2);
      assert.equal(deprecation.getStacks().length, 2);
      assert.equal(deprecation.getStackCount(), 2);
      assert.equal(deprecation.getStacks()[0].callCount, 1);
      assert.equal(deprecation.getStacks()[1].callCount, 1);
    });

    it("does not store multiple stack traces for the same call site", function () {
      const suchFunction = () => grim.deprecate("Use soWow instead.");
      for (let i = 0; i < 3; i++) suchFunction();

      assert.equal(grim.getDeprecations().length, 1);
      const deprecation = grim.getDeprecations()[0];
      assert.equal(deprecation.getCallCount(), 3);
      assert.equal(deprecation.getStacks().length, 1);
      assert.equal(deprecation.getStacks()[0].callCount, 3);
    });
  });

  describe("when metadata is provided as a second argument", function () {
    it("associates the metadata with the stack trace", function () {
      const deprecatedFn = (metadata) => grim.deprecate("It's deprecated.", metadata);

      deprecatedFn({ foo: "bar" });
      deprecatedFn({ baz: "quux" });

      assert.equal(grim.getDeprecations().length, 1);
      const [deprecation] = grim.getDeprecations();
      assert.deepEqual(deprecation.getStacks()[0].metadata, { foo: "bar" });
      assert.deepEqual(deprecation.getStacks()[1].metadata, { baz: "quux" });
    });

    describe("when a packageName is defined", function () {
      it("uses the packageName when grouping deprecations with the same call stack", function () {
        const deprecatedFn = (metadata) => grim.deprecate("It's deprecated.", metadata);

        deprecatedFn({ packageName: "bar" });
        deprecatedFn({ packageName: "bar" });
        deprecatedFn({ packageName: "quux" });
        deprecatedFn({ packageName: "quux" });

        assert.equal(grim.getDeprecations().length, 2);
        let [deprecation1, deprecation2] = grim.getDeprecations();
        assert.equal(deprecation1.callCount, 2);
        assert.deepEqual(deprecation1.getStacks()[0].metadata, { packageName: "bar" });
        assert.equal(deprecation2.callCount, 2);
        assert.deepEqual(deprecation2.getStacks()[0].metadata, { packageName: "quux" });

        grim.addSerializedDeprecation(deprecation1.serialize());
        assert.equal(grim.getDeprecationsLength(), 2);
        [deprecation1, deprecation2] = grim.getDeprecations();
        assert.equal(deprecation1.callCount, 4);
        assert.deepEqual(deprecation1.getStacks()[0].metadata, { packageName: "bar" });
        assert.equal(deprecation2.callCount, 2);
        assert.deepEqual(deprecation2.getStacks()[0].metadata, { packageName: "quux" });
      });
    });
  });

  it("calls console.warn when .logDeprecations is called", function (t) {
    const warn = t.mock.method(console, "warn", () => {});
    const suchFunction = () => grim.deprecate("Use soWow instead.");
    suchFunction();

    assert.equal(warn.mock.callCount(), 0);
    grim.logDeprecations();
    assert.ok(warn.mock.callCount() > 0);
  });

  it("emits the 'updated' event when a new deprecation error is logged", function (t) {
    const updatedHandler = t.mock.fn();
    const subscription = grim.on("updated", updatedHandler);
    t.after(() => subscription.dispose());
    grim.deprecate("Something deprecated was called.");

    assert.ok(updatedHandler.mock.callCount() > 0);
  });

  it("supports JSON serializing/deserializing", function () {
    const metadata = { foo: "bar" };
    grim.deprecate("no good", metadata);

    let [deprecation] = grim.getDeprecations();
    assert.equal(deprecation.getCallCount(), 1);
    assert.equal(grim.getDeprecationsLength(), 1);
    assert.equal(deprecation.getStacks().length, 1);
    assert.equal(deprecation.getStacks()[0].callCount, 1);

    const deserialized = Deprecation.deserialize(deprecation.serialize());
    assert.equal(deserialized.constructor, deprecation.constructor);
    assert.equal(deserialized.getMessage(), deprecation.getMessage());
    assert.equal(deserialized.getOriginName(), deprecation.getOriginName());
    assert.equal(deserialized.getCallCount(), deprecation.getCallCount());
    assert.deepEqual(deserialized.getStacks(), deprecation.getStacks());

    grim.addSerializedDeprecation(deprecation.serialize());
    assert.equal(grim.getDeprecationsLength(), 1);
    assert.equal(deprecation.getCallCount(), 2);
    assert.equal(deprecation.getStacks().length, 1);
    assert.equal(deprecation.getStacks()[0].callCount, 2);

    grim.clearDeprecations();
    grim.addSerializedDeprecation(deprecation.serialize());
    [deprecation] = grim.getDeprecations();
    assert.equal(grim.getDeprecationsLength(), 1);
    assert.equal(deprecation.getCallCount(), 1);
    assert.equal(deprecation.getStacks().length, 1);
    assert.equal(deprecation.getStacks()[0].callCount, 1);
    assert.equal(deserialized.constructor, deprecation.constructor);
    assert.equal(deserialized.getMessage(), deprecation.getMessage());
    assert.equal(deserialized.getOriginName(), deprecation.getOriginName());
    assert.equal(deserialized.getCallCount(), deprecation.getCallCount());
    assert.deepEqual(deserialized.getStacks(), deprecation.getStacks());
  });

  it("preserves serialized frames with null or omitted filenames", function () {
    grim.addSerializedDeprecation({
      message: "Something deprecated was called asynchronously.",
      fileName: "fixture.js",
      lineNumber: 1,
      stacks: [
        [
          { functionName: "deprecated", location: "fixture.js:1:1", fileName: "fixture.js" },
          { functionName: "Promise.all", location: "null:null:null", fileName: null },
          { functionName: "anonymous", location: "unknown" },
        ],
      ],
    });

    const [deprecation] = grim.getDeprecations();
    const [frames] = deprecation.getStacks();
    assert.deepEqual(
      frames.map((frame) => frame.fileName),
      ["fixture.js", null, undefined],
    );
  });

  describe("the shared registry", function () {
    it("exports the object stored on the global", function () {
      // A second copy of this library resolved elsewhere in the tree must hand
      // back the same registry, or deprecations recorded through one copy are
      // invisible to a panel reading through the other.
      assert.equal(grim, global.__grim__);
    });

    it("keeps deprecate replaceable so specs can spy on it", function () {
      const descriptor = Object.getOwnPropertyDescriptor(grim, "deprecate");
      assert.equal(descriptor.writable, true);
      assert.equal(descriptor.configurable, true);
    });

    it("keeps deprecations assignable so specs can snapshot and restore them", function () {
      // The editor's spec harness shallow-clones this table before each suite
      // and assigns it back afterward, so the property has to stay writable and
      // the table has to be a plain object keyed by file name.
      const snapshot = { ...grim.deprecations };
      grim.deprecate("snapshot me");
      assert.equal(grim.getDeprecationsLength(), 1);

      grim.deprecations = snapshot;
      assert.equal(grim.getDeprecationsLength(), 0);
    });
  });
});
