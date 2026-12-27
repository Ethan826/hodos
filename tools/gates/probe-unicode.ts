// One character that each version of Unicode added.
const added = { "15.0": 0x1fae8, "15.1": 0x2ffc, "16.0": 0x1c89, "17.0": 0x1fac8 };
for (const [version, point] of Object.entries(added)) {
  console.log(version, /^\p{Assigned}$/u.test(String.fromCodePoint(point)));
}
