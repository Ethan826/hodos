import Zipper.StructureStatements

/-! S28, without its callers in `rebuild`: the kept index of keys. -/

namespace Hodos.Structure

universe u v w x
variable {N : Type u} {A : Type v} {B : Type x} {K : Type w}

/-! ## Lists -/

/-- No item comes twice, in terms of positions. -/
theorem nodup_iff_at (ks : List K) :
    ks.Nodup ↔ ∀ (i j : Nat) (k : K), ks[i]? = some k → ks[j]? = some k → i = j := by
  induction ks with
  | nil => simp
  | cons m ks ih =>
    rw [List.nodup_cons, ih]
    constructor
    · rintro ⟨hm, h⟩ i j k hi hj
      cases i <;> cases j
      · rfl
      · simp only [List.getElem?_cons_zero, Option.some.injEq, List.getElem?_cons_succ] at hi hj
        exact absurd (hi ▸ List.mem_of_getElem? hj) hm
      · simp only [List.getElem?_cons_zero, Option.some.injEq, List.getElem?_cons_succ] at hi hj
        exact absurd (hj ▸ List.mem_of_getElem? hi) hm
      · simp only [List.getElem?_cons_succ] at hi hj
        rw [h _ _ k hi hj]
    · intro h
      refine ⟨fun hm => ?_, fun i j k hi hj => ?_⟩
      · obtain ⟨i, hi⟩ := List.mem_iff_getElem?.1 hm
        cases h 0 (i + 1) m rfl hi
      · exact Nat.succ.inj (h (i + 1) (j + 1) k hi hj)

/-- `map` with the index, as `setEntry` uses it. -/
theorem choose_eq_set {T : Type v} (es : List T) (p : Nat) (e : T) :
    (es.zipIdx.map fun q => if q.2 = p then e else q.1) = es.set p e := by
  refine List.ext_getElem? fun i => ?_
  simp only [List.getElem?_map, List.getElem?_zipIdx, List.getElem?_set, Option.map_map]
  by_cases h : p = i
  · subst h
    cases hp : es[p]? with
    | none => simp [List.getElem?_eq_none_iff.1 hp]
    | some a => simp [(List.getElem?_eq_some_iff.1 hp).1]
  · have h' : ¬ i = p := fun e => h e.symm
    cases es[i]? <;> simp [h, h']

/-- `filter` with the index, as `dropEntry` uses it. -/
theorem filter_eq_eraseIdx {T : Type v} (es : List T) (p : Nat) :
    (es.zipIdx.filter fun q => q.2 != p).map Prod.fst = es.eraseIdx p := by
  suffices h : ∀ s, ((es.zipIdx s).filter fun q => q.2 != s + p).map Prod.fst = es.eraseIdx p by
    simpa using h 0
  induction es generalizing p with
  | nil => intro s; rfl
  | cons a es ih =>
    intro s
    rw [List.zipIdx_cons]
    cases p with
    | zero =>
      have all : (es.zipIdx (s + 1)).filter (fun q => q.2 != s) = es.zipIdx (s + 1) := by
        refine List.filter_eq_self.2 fun q hq => ?_
        have := (List.mem_zipIdx hq).1
        simp only [bne_iff_ne, ne_eq]
        omega
      simp [all]
    | succ p =>
      have hs : (s != s + (p + 1)) = true := by simp
      simp only [List.filter_cons, hs, ite_true, List.map_cons, List.eraseIdx_cons_succ]
      rw [← ih p (s + 1), show s + (p + 1) = s + 1 + p by omega]

/-! ## The index as an object -/

variable [DecidableEq K]

theorem get_put (index : Index K) (k m : K) (i : Nat) :
    (index.put m i).get k = if m = k then some i else index.get k := by
  induction index with
  | nil => simp [Index.put, Index.get]
  | cons p rest ih =>
    obtain ⟨l, j⟩ := p
    simp only [Index.put]
    split
    · rename_i h
      subst h
      simp only [Index.get]
      split <;> rfl
    · rename_i h
      simp only [Index.get, ih]
      by_cases hl : l = k
      · subst hl
        have : ¬ m = l := fun e => h e.symm
        simp [this]
      · simp [hl]

/-- The later index of a key stays, and an older property stays if the key does not come. -/
theorem get_fold (ks : List K) (nodup : ks.Nodup) (s : Nat) (index : Index K) (k : K) (i : Nat) :
    Index.get k ((ks.zipIdx s).foldl (fun ix p => Index.put p.1 p.2 ix) index) = some i ↔
      (∃ j, ks[j]? = some k ∧ i = s + j) ∨ (k ∉ ks ∧ index.get k = some i) := by
  induction ks generalizing s index with
  | nil => simp
  | cons m ks ih =>
    obtain ⟨hm, hks⟩ := List.nodup_cons.1 nodup
    rw [List.zipIdx_cons, List.foldl_cons, ih hks, get_put]
    constructor
    · rintro (⟨j, hj, rfl⟩ | ⟨hk, h⟩)
      · exact Or.inl ⟨j + 1, hj, by omega⟩
      · split at h
        · rename_i e
          exact Or.inl ⟨0, congrArg some e, (Option.some.inj h).symm⟩
        · rename_i e
          exact Or.inr ⟨fun h => (List.mem_cons.1 h).elim (fun h => e h.symm) hk, h⟩
    · rintro (⟨j, hj, rfl⟩ | ⟨hk, h⟩)
      · cases j with
        | zero =>
          simp only [List.getElem?_cons_zero, Option.some.injEq] at hj
          subst hj
          exact Or.inr ⟨hm, by simp⟩
        | succ j => exact Or.inl ⟨j, hj, by omega⟩
      · rw [List.mem_cons, not_or] at hk
        exact Or.inr ⟨hk.2, by simp [Ne.symm hk.1, h]⟩

theorem positionsOf_eq (key : N → K) (es : List (N × CodeTree K N A)) :
    positionsOf key es = Index.fromEntries (keys key es).zipIdx := by
  simp only [positionsOf, keys, names, List.map_map, List.zipIdx_map]
  rfl

theorem indexes_positionsOf {key : N → K} {es : List (N × CodeTree K N A)}
    (h : (keys key es).Nodup) : Indexes (positionsOf key es) (keys key es) := by
  intro k i
  rw [positionsOf_eq, Index.fromEntries, get_fold _ h]
  simp [Index.get]

/-- One index gives one position for a key, so an index that is right leaves no key twice. -/
theorem nodup_of_indexes {index : Index K} {ks : List K} (h : Indexes index ks) : ks.Nodup := by
  refine (nodup_iff_at ks).2 fun i j k hi hj => ?_
  exact Option.some.inj (((h k i).2 hi).symm.trans ((h k j).2 hj))

/-- An index is right for one list only. -/
theorem indexes_unique {index : Index K} {ks ls : List K} (h : Indexes index ks)
    (h' : Indexes index ls) : ks = ls := by
  refine List.ext_getElem? fun i => Option.ext fun k => ?_
  rw [← h, ← h']

/-! ## The functions that make trees -/

omit [DecidableEq K] in
theorem keys_set {T : Type v} (key : N → K) (es : List (N × T)) (p : Nat) (e : N × T) :
    keys key (es.set p e) = (keys key es).set p (key e.1) := by
  simp [keys, names, List.map_set]

/-- `hasNewKey` finds nothing: the keys are those of before. -/
theorem keys_kept (key : N → K) (es : List (N × CodeTree K N A)) (p : Nat)
    (e : N × CodeTree K N A)
    (h : (es.zipIdx.any fun q => q.2 == p && key q.1.1 != key e.1) = false) :
    keys key (es.set p e) = keys key es := by
  rw [keys_set]
  refine List.ext_getElem? fun i => ?_
  rw [List.getElem?_set]
  split
  · rename_i hp
    subst hp
    split
    · rename_i hl
      have hl' : p < es.length := by simpa [keys, names] using hl
      have hm : (es[p], p) ∈ es.zipIdx := List.mem_iff_getElem?.2 ⟨p, by simp [hl']⟩
      have := List.any_eq_false.1 h _ hm
      simp only [beq_self_eq_true, Bool.true_and, bne_iff_ne, ne_eq, Decidable.not_not] at this
      simp [keys, names, hl', this]
    · rename_i hl
      rw [List.getElem?_eq_none_iff.2 (by omega)]
  · rfl

theorem setEntry_entries (key : N → K) (p : Nat) (e : N × CodeTree K N A) (t : CodeTree K N A) :
    (setEntry key p e t).entries = t.entries.set p e := by
  simp only [setEntry, choose_eq_set]
  split <;> rfl

theorem dropEntry_entries (key : N → K) (p : Nat) (t : CodeTree K N A) :
    (dropEntry key p t).entries = t.entries.eraseIdx p := by
  simp only [dropEntry, filter_eq_eraseIdx]
  rfl

theorem setEntry_right {key : N → K} {t : CodeTree K N A} (h : IndexRight key t) (p : Nat)
    (e : N × CodeTree K N A) (nodup : (keys key (setEntry key p e t).entries).Nodup) :
    IndexRight key (setEntry key p e t) := by
  rw [setEntry_entries] at nodup
  simp only [setEntry, choose_eq_set]
  split
  · exact indexes_positionsOf nodup
  · rename_i hn
    have := keys_kept key t.entries p e (by simpa using hn)
    show Indexes t.positions (keys key (t.entries.set p e))
    rw [this]
    exact h

omit [DecidableEq K] in
theorem nodup_eraseIdx {key : N → K} {es : List (N × CodeTree K N A)} (h : (keys key es).Nodup)
    (p : Nat) : (keys key (es.eraseIdx p)).Nodup :=
  h.sublist (((List.eraseIdx_sublist es p).map Prod.fst).map key)

theorem dropEntry_right {key : N → K} {t : CodeTree K N A} (h : IndexRight key t) (p : Nat) :
    IndexRight key (dropEntry key p t) := by
  simp only [dropEntry, filter_eq_eraseIdx]
  exact indexes_positionsOf (nodup_eraseIdx (nodup_of_indexes h) p)

theorem s28 : S28.{u, v, w, x} := by
  intro N A B K _ key
  refine ⟨fun a es h => indexes_positionsOf h, fun t h => ⟨fun b es he => ?_,
    fun p e => setEntry_right h p e, fun e he => indexes_positionsOf he, dropEntry_right h⟩⟩
  show Indexes t.positions (keys key es)
  rw [he]
  exact h

theorem s28_exact : S28_exact.{u, v, w, x} := by
  intro N A B K _ key
  refine ⟨fun a es => ⟨nodup_of_indexes, indexes_positionsOf⟩, fun t h =>
    ⟨nodup_of_indexes h, fun b es => ⟨fun h' => indexes_unique h' h, fun he => ?_⟩⟩⟩
  exact ((s28 N A B K key).2 t h).1 b es he

end Hodos.Structure
