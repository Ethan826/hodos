import Zipper.StructureZipper

/-! S28, the callers of `refill`: `setEntry`, and `rebuild` with its levels. -/

namespace Hodos.Structure
open CodeZipper

universe u v w x y
variable {N : Type u} {A : Type v} {K : Type w} {B : Type x} {R : Type y}

/-- What `rebuild` reads of a stop: its name, and its tree. -/
def CodeStop.entry (stop : CodeStop K N A) : N × CodeTree K N A := (stop.name, stop.zipper.focusOf)

/-- The number of entries of all trees of a level. -/
def total (es : List (N × CodeTree K N A)) : Nat := sizeKids (meaningKids es)

theorem total_cons (e : N × CodeTree K N A) (es : List (N × CodeTree K N A)) :
    total (e :: es) = 1 + total e.2.entries + total es := by
  obtain ⟨n, t⟩ := e
  rw [total, meaningKids, sizeKids, meaning_eq, Tree.size]
  rfl

theorem total_append (es fs : List (N × CodeTree K N A)) :
    total (es ++ fs) = total es + total fs := by
  induction es with
  | nil => simp [total, meaningKids, sizeKids]
  | cons e es ih => rw [List.cons_append, total_cons, total_cons, ih]; omega

/-- The next level has every entry of this one, but for the entries that stand in it. -/
theorem total_below (es : List (N × CodeTree K N A)) :
    total (es.flatMap fun e => e.2.entries) + es.length = total es := by
  induction es with
  | nil => rfl
  | cons e es ih => rw [List.flatMap_cons, total_append, total_cons, List.length_cons]; omega

theorem length_le_total (es : List (N × CodeTree K N A)) : es.length ≤ total es := by
  rw [← total_below es]; omega

theorem total_mem {es : List (N × CodeTree K N A)} {e : N × CodeTree K N A} (h : e ∈ es) :
    total e.2.entries ≤ total es := by
  induction es with
  | nil => cases h
  | cons d es ih =>
    rw [total_cons]
    rcases List.mem_cons.1 h with rfl | h
    · omega
    · have := ih h; omega

theorem size_total (t : CodeTree K N A) : t.meaning.size = 1 + total t.entries := by
  rw [meaning_eq, Tree.size]; rfl

/-! ## The stops -/

/-- `stopsBelow` finds each entry of the folder, in order. -/
theorem stopsBelow_entries {steps : Nat} {z : CodeZipper K N A} (order : Nat)
    (enough : z.focusOf.entries.length ≤ steps) :
    (stopsBelow steps z order).map CodeStop.entry = z.focusOf.entries := by
  simp only [stopsBelow]
  split
  · rename_i h
    rw [List.isEmpty_iff.1 h]; rfl
  · suffices h : ∀ (fuel i start : Nat), z.focusOf.entries.length ≤ fuel + i →
        (loop (fun cursor : Nat × Nat => (entryAt cursor.1 z.focusOf).map fun entry =>
          (CodeStop.mk entry.1 cursor.2 (within z entry cursor.1),
            (cursor.1 + 1, cursor.2 + entry.2.size))) fuel (i, start)).map CodeStop.entry =
          z.focusOf.entries.drop i from h steps 0 (order + 1) enough
    intro fuel
    induction fuel with
    | zero => intro i start h; rw [List.drop_eq_nil_of_le (by omega)]; rfl
    | succ fuel ih =>
      intro i start h
      simp only [loop, entryAt]
      by_cases hi : i < z.focusOf.entries.length
      · rw [List.getElem?_eq_getElem hi, List.drop_eq_getElem_cons hi]
        exact congrArg (_ :: ·) (ih (i + 1) _ (by omega))
      · rw [List.getElem?_eq_none_iff.2 (by omega), List.drop_eq_nil_of_le (by omega)]
        rfl

theorem below_entries {steps : Nat} {level : List (CodeStop K N A)}
    (enough : total (level.map CodeStop.entry) ≤ steps) :
    (level.flatMap fun stop => stopsBelow steps stop.zipper stop.order).map CodeStop.entry =
      (level.map CodeStop.entry).flatMap fun e => e.2.entries := by
  rw [List.map_flatMap, List.flatMap_map]
  rw [List.flatMap_def, List.flatMap_def]
  refine congrArg List.flatten (List.map_congr_left fun stop h => stopsBelow_entries _ ?_)
  have h1 := total_mem (List.mem_map_of_mem (f := CodeStop.entry) h)
  have h2 := length_le_total stop.zipper.focusOf.entries
  exact Nat.le_trans h2 (Nat.le_trans h1 enough)

/-! ## The new entries -/

/--
Each call of `fill` gets the names of its old tree. So whatever `fill` gives for
such calls holds for every new entry. `Q` is what is known of the old trees.
-/
structure Fills (fill : CodeTree K N A → B → List (N × R) → R) (Q : CodeTree K N A → Prop)
    (P : R → Prop) : Prop where
  below : ∀ t, Q t → ∀ e ∈ t.entries, Q e.2
  makes : ∀ old b es, Q old → Granted old es → (∀ e ∈ es, P e.2) → P (fill old b es)

theorem rebuildLevel_ok {fill : CodeTree K N A → B → List (N × R) → R}
    {Q : CodeTree K N A → Prop} {P : R → Prop} (ok : Fills fill Q P) {steps : Nat}
    (valueAt : CodeZipper K N A → Nat → B) {below : List (N × R)} {level : List (CodeStop K N A)}
    (enough : level.length ≤ steps) (old : ∀ stop ∈ level, Q stop.zipper.focusOf)
    (new : ∀ e ∈ below, P e.2)
    (same : names below = names ((level.map CodeStop.entry).flatMap fun e => e.2.entries)) :
    names (rebuildLevel steps fill valueAt below level) = names (level.map CodeStop.entry) ∧
      ∀ e ∈ rebuildLevel steps fill valueAt below level, P e.2 := by
  simp only [rebuildLevel]
  suffices h : ∀ (fuel i start : Nat), level.length ≤ fuel + i →
      names (below.drop start) =
        names (((level.drop i).map CodeStop.entry).flatMap fun e => e.2.entries) →
      let made := loop (fun cursor : Nat × Nat => (level[cursor.1]?).map fun stop =>
        ((stop.name, fill stop.zipper.focusOf (valueAt stop.zipper stop.order)
          ((below.drop cursor.2).take
            (cursor.2 + stop.zipper.focusOf.entries.length - cursor.2))),
          (cursor.1 + 1, cursor.2 + stop.zipper.focusOf.entries.length))) fuel (i, start)
      names made = names ((level.drop i).map CodeStop.entry) ∧ ∀ e ∈ made, P e.2 from
    h steps 0 0 enough same
  intro fuel
  induction fuel with
  | zero =>
    intro i start h _
    rw [List.drop_eq_nil_of_le (by omega)]
    exact ⟨rfl, nofun⟩
  | succ fuel ih =>
    intro i start h hn
    by_cases hi : i < level.length
    · rw [List.drop_eq_getElem_cons hi, List.map_cons, List.flatMap_cons, names_append] at hn
      have len : (names level[i].entry.2.entries).length =
          level[i].zipper.focusOf.entries.length := by simp [names, CodeStop.entry]
      have here : names ((below.drop start).take level[i].zipper.focusOf.entries.length) =
          names level[i].zipper.focusOf.entries := by
        rw [names, List.map_take, ← names, hn, ← len, List.take_left]
        rfl
      have rest : names (below.drop (start + level[i].zipper.focusOf.entries.length)) =
          names (((level.drop (i + 1)).map CodeStop.entry).flatMap fun e => e.2.entries) := by
        rw [← List.drop_drop, names, List.map_drop, ← names, hn, ← len, List.drop_left]
      obtain ⟨h1, h2⟩ := ih (i + 1) _ (by omega) rest
      simp only [loop, List.getElem?_eq_getElem hi, Option.map_some, List.drop_eq_getElem_cons hi]
      refine ⟨congrArg (level[i].name :: ·) h1, fun e he => ?_⟩
      rcases List.mem_cons.1 he with rfl | he
      · refine ok.makes _ _ _ (old _ (List.getElem_mem hi)) ?_ fun e he => ?_
        · rw [Nat.add_sub_cancel_left]; exact here
        · exact new e (List.mem_of_mem_drop (List.mem_of_mem_take he))
      · exact h2 e he
    · simp only [loop, List.getElem?_eq_none_iff.2 (Nat.not_lt.1 hi), Option.map_none]
      rw [List.drop_eq_nil_of_le (by omega)]
      exact ⟨rfl, nofun⟩

theorem levels_ok {fill : CodeTree K N A → B → List (N × R) → R}
    {Q : CodeTree K N A → Prop} {P : R → Prop} (ok : Fills fill Q P) {steps : Nat}
    (valueAt : CodeZipper K N A → Nat → B) (fuel : Nat) {level : List (CodeStop K N A)}
    (enough : total (level.map CodeStop.entry) ≤ fuel)
    (enough' : total (level.map CodeStop.entry) ≤ steps)
    (old : ∀ e ∈ level.map CodeStop.entry, Q e.2) :
    let made := (loop (nextLevel steps) fuel level).foldr
      (fun level below => rebuildLevel steps fill valueAt below level) []
    names made = names (level.map CodeStop.entry) ∧ ∀ e ∈ made, P e.2 := by
  induction fuel generalizing level with
  | zero =>
    cases level with
    | nil => exact ⟨rfl, nofun⟩
    | cons s ss => rw [List.map_cons, total_cons] at enough; omega
  | succ fuel ih =>
    cases level with
    | nil => exact ⟨rfl, nofun⟩
    | cons s ss =>
      have next := below_entries enough'
      have count := total_below ((s :: ss).map CodeStop.entry)
      rw [← next] at count
      have pos : 0 < ((s :: ss).map CodeStop.entry).length := by simp
      obtain ⟨h1, h2⟩ := ih (level := (s :: ss).flatMap fun stop =>
          stopsBelow steps stop.zipper stop.order) (by omega) (by omega) (by
        rw [next]
        intro e he
        obtain ⟨d, hd, he⟩ := List.mem_flatMap.1 he
        exact ok.below _ (old d hd) e he)
      rw [next] at h1
      refine rebuildLevel_ok ok valueAt ?_ (fun stop h => old _ (List.mem_map_of_mem h)) h2 h1
      have := length_le_total ((s :: ss).map CodeStop.entry)
      rw [List.length_map] at this
      omega

theorem rebuildWith_ok {fill : CodeTree K N A → B → List (N × R) → R}
    {Q : CodeTree K N A → Prop} {P : R → Prop} (ok : Fills fill Q P) {steps : Nat}
    (valueAt : CodeZipper K N A → Nat → B) {z : CodeZipper K N A} (old : Q z.focusOf)
    (enough : z.focusOf.meaning.size ≤ steps) : P (rebuildWith steps fill valueAt z) := by
  rw [size_total] at enough
  have first := stopsBelow_entries (steps := steps) (z := z) 0
    (by have := length_le_total z.focusOf.entries; omega)
  obtain ⟨h1, h2⟩ := levels_ok ok (steps := steps) valueAt steps (level := stopsBelow steps z 0)
    (by rw [first]; omega) (by rw [first]; omega) (by rw [first]; exact ok.below _ old)
  rw [first] at h1
  exact ok.makes _ _ _ old h1 h2

theorem s28_callers : S28_callers.{u, v, w, x} := by
  intro N A B K _ key
  refine ⟨fun t p e h => ⟨?_, ?_⟩, fun z steps valueAt enough => ⟨?_, fun good => ?_⟩⟩
  · simp only [setEntry, h]
    rfl
  · rw [choose_eq_set]
    exact keys_kept key t.entries p e h
  · exact rebuildWith_ok (Q := fun _ => True) (P := id)
      (Fills.mk (fun _ _ _ _ => trivial) fun _ _ _ _ granted all => (⟨granted, all⟩ : _ ∧ _))
      valueAt trivial enough
  · refine rebuildWith_ok (Q := CodeTree.Good key) (P := CodeTree.Good key)
      ⟨fun t h => ((good_iff _ _).1 h).2.2, fun old b es h granted all => ?_⟩ valueAt good enough
    refine good_seal ?_ all
    have : keys key es = keys key old.entries := congrArg (List.map key) granted
    rw [this]
    exact ((good_iff _ _).1 h).1

end Hodos.Structure
