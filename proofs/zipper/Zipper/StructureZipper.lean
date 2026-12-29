import Zipper.StructureIndex
import Zipper.Keys

/-! S27: a zipper of the code means a zipper of the model. -/

namespace Hodos.Structure
open CodeZipper

universe u v w
variable {N : Type u} {A : Type v} {K : Type w}

/-! ## Trees and their meaning -/

theorem meaningKids_eq (es : List (N × CodeTree K N A)) :
    meaningKids es = es.map fun p => (p.1, p.2.meaning) := by
  induction es with
  | nil => rfl
  | cons p es ih => simp [meaningKids, ih]

theorem meaningKids_append (es fs : List (N × CodeTree K N A)) :
    meaningKids (es ++ fs) = meaningKids es ++ meaningKids fs := by
  simp [meaningKids_eq]

theorem keys_meaning (key : N → K) (es : List (N × CodeTree K N A)) :
    keys key (meaningKids es) = keys key es := by
  simp [meaningKids_eq, keys, names]

theorem meaning_eq (t : CodeTree K N A) : t.meaning = .node t.value (meaningKids t.entries) := by
  obtain ⟨a, es, index, n⟩ := t
  simp only [CodeTree.meaning, CodeTree.value, CodeTree.entries]

theorem children_meaning (t : CodeTree K N A) : t.meaning.children = meaningKids t.entries := by
  rw [meaning_eq]; rfl

theorem value_meaning (t : CodeTree K N A) : t.meaning.value = t.value := by
  rw [meaning_eq]; rfl

theorem setEntry_value [DecidableEq K] (key : N → K) (p : Nat) (e : N × CodeTree K N A)
    (t : CodeTree K N A) : (setEntry key p e t).value = t.value := by
  simp only [setEntry]
  split <;> rfl

theorem setEntry_meaning [DecidableEq K] (key : N → K) {p : Nat} (n : N) (s t : CodeTree K N A)
    (h : p < t.entries.length) : (setEntry key p (n, s) t).meaning =
      .node t.value (meaningKids (t.entries.take p) ++
        (n, s.meaning) :: meaningKids (t.entries.drop (p + 1))) := by
  rw [meaning_eq, setEntry_value, setEntry_entries, List.set_eq_take_append_cons_drop, ite_eq_left h,
    meaningKids_append]
  rfl

theorem dropEntry_meaning [DecidableEq K] (key : N → K) (p : Nat) (t : CodeTree K N A) :
    (dropEntry key p t).meaning =
      .node t.value (meaningKids (t.entries.take p) ++ meaningKids (t.entries.drop (p + 1))) := by
  rw [meaning_eq, dropEntry_entries, List.eraseIdx_eq_take_drop_succ, meaningKids_append]
  rfl

/-! ## Trees and the property -/

theorem foldl_size (es : List (N × CodeTree K N A)) (n : Nat) :
    es.foldl (fun sum entry => sum + entry.2.size) n = n + (es.map fun p => p.2.size).sum := by
  induction es generalizing n with
  | nil => rfl
  | cons p es ih => simp [ih, Nat.add_assoc]

variable [DecidableEq K]

theorem goodKids_mem (key : N → K) (es : List (N × CodeTree K N A)) :
    GoodKids key es ↔ ∀ p ∈ es, p.2.Good key := by
  induction es with
  | nil => simp [GoodKids]
  | cons p es ih => simp [GoodKids, ih]

theorem good_iff (key : N → K) (t : CodeTree K N A) : t.Good key ↔
    IndexRight key t ∧ t.size = 1 + (t.entries.map fun p => p.2.size).sum ∧
      ∀ p ∈ t.entries, p.2.Good key := by
  obtain ⟨a, es, index, n⟩ := t
  rw [CodeTree.Good, goodKids_mem]
  rfl

/-- Every tree that `seal` makes has the right size. -/
theorem good_seal {key : N → K} {a : A} {es : List (N × CodeTree K N A)} {index : Index K}
    (h : Indexes index (keys key es)) (h' : ∀ p ∈ es, p.2.Good key) :
    (sealTree a es index).Good key :=
  (good_iff _ _).2 ⟨h, foldl_size es 1, h'⟩

theorem good_makeChecked {key : N → K} {a : A} {es : List (N × CodeTree K N A)}
    (h : (keys key es).Nodup) (h' : ∀ p ∈ es, p.2.Good key) : (makeChecked key a es).Good key :=
  good_seal (indexes_positionsOf h) h'

theorem good_nodup {key : N → K} {t : CodeTree K N A} (h : t.Good key) :
    (keys key t.entries).Nodup := nodup_of_indexes ((good_iff _ _).1 h).1

theorem setEntry_good {key : N → K} {t : CodeTree K N A} (h : t.Good key) {p : Nat}
    {e : N × CodeTree K N A} (he : e.2.Good key)
    (nodup : (keys key (t.entries.set p e)).Nodup) : (setEntry key p e t).Good key := by
  obtain ⟨h1, -, h3⟩ := (good_iff _ _).1 h
  have hr := setEntry_right h1 p e (by rw [setEntry_entries]; exact nodup)
  have hs : (setEntry key p e t).size =
      1 + ((setEntry key p e t).entries.map fun p => p.2.size).sum := by
    simp only [setEntry]
    split <;> exact foldl_size _ 1
  refine (good_iff _ _).2 ⟨hr, hs, fun q hq => ?_⟩
  rw [setEntry_entries] at hq
  rcases List.mem_or_eq_of_mem_set hq with hq | rfl
  · exact h3 q hq
  · exact he

theorem dropEntry_good {key : N → K} {t : CodeTree K N A} (h : t.Good key) (p : Nat) :
    (dropEntry key p t).Good key := by
  obtain ⟨-, -, h3⟩ := (good_iff _ _).1 h
  simp only [dropEntry, filter_eq_eraseIdx]
  exact good_makeChecked (nodup_eraseIdx (good_nodup h) p)
    fun q hq => h3 q (List.mem_of_mem_eraseIdx hq)

theorem addEntry_good {key : N → K} {t : CodeTree K N A} (h : t.Good key)
    {e : N × CodeTree K N A} (he : e.2.Good key) (free : key e.1 ∉ keys key t.entries) :
    (addEntry key e t).Good key := by
  obtain ⟨-, -, h3⟩ := (good_iff _ _).1 h
  refine good_makeChecked ?_ fun q hq => ?_
  · have : keys key (t.entries ++ [e]) = keys key t.entries ++ [key e.1] := by simp [keys, names]
    rw [this, List.nodup_append]
    refine ⟨good_nodup h, by simp, fun a ha b hb e => ?_⟩
    rw [List.mem_singleton] at hb
    exact free (hb ▸ e ▸ ha)
  · rcases List.mem_append.1 hq with hq | hq
    · exact h3 q hq
    · rw [List.mem_singleton.1 hq]; exact he

theorem setValue_good {key : N → K} {t : CodeTree K N A} (h : t.Good key) (a : A) :
    (setValue a t).Good key := by
  obtain ⟨b, es, index, n⟩ := t
  simp only [setValue, CodeTree.Good] at h ⊢
  exact h

omit [DecidableEq K] in
/-- One key is at one position, so a key that is free elsewhere can go there. -/
theorem nodup_set {ks : List K} (h : ks.Nodup) {p : Nat} {k : K}
    (free : ∀ i : Nat, ks[i]? = some k → i = p) : (ks.set p k).Nodup := by
  rw [nodup_iff_at] at h ⊢
  intro i j m hi hj
  have at_p : ∀ i : Nat, (ks.set p k)[i]? = some m → (i = p ∧ m = k) ∨ ks[i]? = some m := by
    intro i hi
    rw [List.getElem?_set] at hi
    split at hi
    · rename_i e
      split at hi
      · exact Or.inl ⟨e.symm, (Option.some.inj hi).symm⟩
      · cases hi
    · exact Or.inr hi
  rcases at_p i hi with ⟨ei, em⟩ | hi' <;> rcases at_p j hj with ⟨ej, em'⟩ | hj'
  · exact ei.trans ej.symm
  · exact ei.trans (free j (em ▸ hj')).symm
  · exact (free i (em' ▸ hi')).trans ej.symm
  · exact h i j m hi' hj'

/-- Meaning and property of the folder that `closeOver` makes. -/
theorem setEntry_place {key : N → K} {t s : CodeTree K N A} {p : Nat} {n : N}
    (h : t.Good key) (hs : s.Good key)
    (free : ∀ i : Nat, (keys key t.entries)[i]? = some (key n) → i = p) :
    (setEntry key p (n, s) t).Good key := by
  refine setEntry_good h hs ?_
  rw [keys_set]
  exact nodup_set (good_nodup h) free

/-! ## The kept index finds what the model finds -/

theorem indexOfKey_some {key : N → K} {t : CodeTree K N A} (h : t.Good key) {n : N} {i : Nat} :
    indexOfKey key n t = some i ↔ (keys key t.entries)[i]? = some (key n) :=
  ((good_iff _ _).1 h).1 _ _

theorem indexOfKey_none {key : N → K} {t : CodeTree K N A} (h : t.Good key) {n : N} :
    indexOfKey key n t = none ↔ key n ∉ keys key t.entries := by
  rw [Option.eq_none_iff_forall_ne_some, List.mem_iff_getElem?, not_exists]
  exact forall_congr' fun i => not_congr (indexOfKey_some h)

omit [DecidableEq K] in
theorem keys_at (key : N → K) (es : List (N × CodeTree K N A)) (i : Nat) :
    (keys key es)[i]? = es[i]?.map fun e => key e.1 := by
  simp [keys, names, Function.comp_def]

/-! ## Zippers -/

omit [DecidableEq K] in
theorem focus_replace (t : CodeTree K N A) (z : CodeZipper K N A) :
    (replace t z).focusOf = t := by cases z <;> rfl

omit [DecidableEq K] in
theorem meaning_replace (t : CodeTree K N A) (z : CodeZipper K N A) :
    (replace t z).meaning = ⟨t.meaning, z.crumbs⟩ := by cases z <;> rfl

theorem good_focus {key : N → K} {z : CodeZipper K N A} (h : z.Good key) :
    z.focusOf.Good key := by
  cases z with
  | atTop t => exact h
  | under t above p n => exact h.2.1

theorem good_replace {key : N → K} {z : CodeZipper K N A} (h : z.Good key)
    {t : CodeTree K N A} (ht : t.Good key) : (replace t z).Good key := by
  cases z with
  | atTop s => exact ht
  | under s above p n => exact ⟨h.1, ht, h.2.2⟩

theorem agrees_some {key : N → K} {z : CodeZipper K N A} {y : Zipper N A} (h : z.Good key)
    (h' : z.meaning = y) : Agrees key (some z) (some y) :=
  ⟨fun _ e => Option.some.inj e ▸ h, congrArg some h'⟩

theorem agrees_none (key : N → K) :
    Agrees key (none : Option (CodeZipper K N A)) none := ⟨nofun, rfl⟩

omit [DecidableEq K] in
theorem downAt_meaning (z : CodeZipper K N A) (i : Nat) : Zipper.downAt i z.meaning =
    z.focusOf.entries[i]?.map fun e => (within z e i).meaning := by
  simp only [Zipper.downAt, meaning, children_meaning, value_meaning, meaningKids_eq,
    List.getElem?_map, Option.map_map, ← List.map_take, ← List.map_drop]
  refine congrArg (Option.map · _) (funext fun e => ?_)
  simp [within, sealZipper, focusOf, crumbs, meaningKids_eq]

theorem good_within {key : N → K} {z : CodeZipper K N A} (h : z.Good key) {i : Nat}
    {e : N × CodeTree K N A} (he : z.focusOf.entries[i]? = some e) :
    (within z e i).Good key := by
  have hf := good_focus h
  refine ⟨h, ((good_iff _ _).1 hf).2.2 e (List.mem_of_getElem? he),
    (List.getElem?_eq_some_iff.1 he).1, fun j hj => ?_⟩
  exact (nodup_iff_at _).1 (good_nodup hf) j i _ hj (by rw [keys_at, he]; rfl)

theorem agrees_enter {key : N → K} {z : CodeZipper K N A} (h : z.Good key) (i : Nat) :
    Agrees key (enter i z) (Zipper.downAt i z.meaning) := by
  rw [downAt_meaning, enter, entryAt]
  cases he : z.focusOf.entries[i]? with
  | none => exact agrees_none key
  | some e => exact agrees_some (good_within h he) rfl

omit [DecidableEq K] in
theorem children_at (z : CodeZipper K N A) (i : Nat) : z.children[i]? = enter i z := by
  simp only [children, enter, entryAt, List.getElem?_map, List.getElem?_zipIdx, Option.map_map]
  cases z.focusOf.entries[i]? <;> simp

theorem indexOfKey_position {key : N → K} {t : CodeTree K N A} (h : t.Good key) (n : N) :
    indexOfKey key n t = positionOfKey key (key n) t.meaning.children := by
  rw [children_meaning]
  cases e : positionOfKey key (key n) (meaningKids t.entries) with
  | none => rw [indexOfKey_none h, ← keys_meaning]; exact positionOfKey_none.1 e
  | some i =>
    rw [indexOfKey_some h, ← keys_meaning]
    obtain ⟨b, m, s, r, hs, rfl, hk⟩ := positionOfKey_some e
    rw [hs, keys_split, ← hk]
    have : b.length = (keys key b).length := by simp [keys, names]
    rw [this]
    simp

/-! The property gives distinct keys in the whole tree of the meaning. -/

mutual
theorem tree_keyWF (key : N → K) : (t : CodeTree K N A) → t.Good key → t.meaning.KeyWF key
  | .node a es index n => fun h => by
    rw [CodeTree.Good] at h
    rw [CodeTree.meaning, Tree.KeyWF, keys_meaning]
    exact ⟨nodup_of_indexes h.1, kids_keyWF key es h.2.2⟩
theorem kids_keyWF (key : N → K) :
    (es : List (N × CodeTree K N A)) → GoodKids key es → KeyWFKids key (meaningKids es)
  | [] => fun _ => trivial
  | (_, t) :: es => fun h => ⟨tree_keyWF key t h.1, kids_keyWF key es h.2⟩
end

mutual
theorem tree_size (key : N → K) : (t : CodeTree K N A) → t.Good key → t.size = t.meaning.size
  | .node a es index n => fun h => by
    rw [CodeTree.Good] at h
    rw [CodeTree.meaning, Tree.size, ← kids_size key es h.2.2]
    exact h.2.1
theorem kids_size (key : N → K) : (es : List (N × CodeTree K N A)) → GoodKids key es →
    (es.map fun p => p.2.size).sum = sizeKids (meaningKids es)
  | [] => fun _ => rfl
  | (_, t) :: es => fun h => by
    rw [List.map_cons, List.sum_cons, meaningKids, sizeKids, tree_size key t h.1,
      kids_size key es h.2]
end

theorem s27_size : S27_size.{u, v, w} := fun _ _ _ _ key t h => tree_size key t h

omit [DecidableEq K] in
/-- Another tree in the place of the focus keeps the keys apart. -/
theorem keyWF_refocus {key : N → K} {t t' : Tree N A} {cs : List (Crumb N A)}
    (h : (Zipper.mk t cs).KeyWF key) (h' : t'.KeyWF key) : (Zipper.mk t' cs).KeyWF key := by
  rw [zipper_keyWF_iff] at h ⊢
  exact wf_rebuild (t := t.rekey key) h ((keyWF_iff key t').1 h')

/-- The folder of the meaning, one level up. -/
def closed (z : CodeZipper K N A) (t : CodeTree K N A) (p : Nat) (n : N) : Tree N A :=
  .node z.focusOf.value (meaningKids (z.focusOf.entries.take p) ++
    (n, t.meaning) :: meaningKids (z.focusOf.entries.drop (p + 1)))

omit [DecidableEq K] in
theorem up_meaning (t : CodeTree K N A) (z : CodeZipper K N A) (p : Nat) (n : N) :
    Zipper.up (under t z p n).meaning = some ⟨closed z t p n, z.crumbs⟩ := rfl

theorem close_good {key : N → K} {t : CodeTree K N A} {z : CodeZipper K N A} {p : Nat} {n : N}
    (h : (under t z p n).Good key) : (close key t ⟨z, p, n⟩).Good key :=
  good_replace h.1 (setEntry_place (good_focus h.1) h.2.1 h.2.2.2)

theorem close_meaning {key : N → K} {t : CodeTree K N A} {z : CodeZipper K N A} {p : Nat} {n : N}
    (h : (under t z p n).Good key) :
    (close key t ⟨z, p, n⟩).meaning = ⟨closed z t p n, z.crumbs⟩ := by
  rw [close, meaning_replace, setEntry_meaning key n t _ h.2.2.1]
  rfl

theorem s27_keyWF : S27_keyWF.{u, v, w} := by
  intro N A K _ key z h
  induction z with
  | atTop t => exact tree_keyWF key t h
  | under t above p n ih =>
    have := keyWF_refocus (ih h.1) (tree_keyWF key _
      (setEntry_place (good_focus h.1) h.2.1 h.2.2.2))
    rw [setEntry_meaning key n t _ h.2.2.1] at this
    exact this

/-! ### `down` and `follow` -/

theorem agrees_down [DecidableEq N] {key : N → K} {isSame : N → N → Bool}
    (same : Decides key isSame) {z : CodeZipper K N A} (h : z.Good key) (n : N) :
    Agrees key (down key isSame n z) (Zipper.down n z.meaning) := by
  rw [← s21_down N A K key isSame n z.meaning same (s27_keyWF N A K key z h)]
  have hc : z.meaning.focus.children = z.focusOf.meaning.children := rfl
  simp only [down, indexOf, Zipper.downByKey, hc, indexOfKey_position (good_focus h)]
  cases positionOfKey key (key n) z.focusOf.meaning.children with
  | none => exact agrees_none key
  | some i =>
    simp only [Option.bind_some, entryAt, children_meaning, meaningKids_eq, List.getElem?_map]
    cases z.focusOf.entries[i]? with
    | none => exact agrees_none key
    | some e =>
      simp only [Option.bind_some, Option.map_some]
      split
      · exact agrees_enter h i
      · exact agrees_none key

theorem agrees_follow [DecidableEq N] {key : N → K} {isSame : N → N → Bool}
    (same : Decides key isSame) (ns : List N) {z : CodeZipper K N A} (h : z.Good key) :
    Agrees key (follow key isSame ns z) (Zipper.follow ns z.meaning) := by
  have stuck : ∀ ns : List N, ns.foldl (fun reached n => reached.bind (down key isSame n))
      (none : Option (CodeZipper K N A)) = none := by
    intro ns
    induction ns with
    | nil => rfl
    | cons n ns ih => exact ih
  induction ns generalizing z with
  | nil => exact agrees_some h rfl
  | cons n ns ih =>
    obtain ⟨good, mean⟩ := agrees_down same h n
    simp only [follow, List.foldl_cons, Option.bind_some, Zipper.follow, ← mean]
    cases e : down key isSame n z with
    | none => rw [stuck]; exact agrees_none key
    | some y => exact ih (good y e)

/-! ### `up`, `top`, `root`, and `segments` -/

omit [DecidableEq K] in
/-- An unchanged entry, put back, gives the folder that was there. -/
theorem closed_unchanged {z : CodeZipper K N A} {t : CodeTree K N A} {p : Nat} {n : N}
    (h : z.focusOf.entries[p]? = some (n, t)) :
    (⟨closed z t p n, z.crumbs⟩ : Zipper N A) = z.meaning := by
  obtain ⟨hp, he⟩ := List.getElem?_eq_some_iff.1 h
  have split : z.focusOf.entries =
      z.focusOf.entries.take p ++ (n, t) :: z.focusOf.entries.drop (p + 1) := by
    rw [← he, List.getElem_cons_drop, List.take_append_drop]
  rw [meaning, meaning_eq z.focusOf]
  conv => rhs; rw [split, meaningKids_append]
  rfl

theorem s27_branches : S27_branches.{u, v, w} := by
  intro N A K _ key same t above p n sound h
  obtain ⟨hp, -⟩ := h.2.2
  refine ⟨above.focusOf.entries[p], List.getElem?_eq_getElem hp, fun hu => ?_, fun hu => ?_,
    close_good h, by rw [close_meaning h, up_meaning]⟩
  · refine ⟨by simp only [closeOver, entryAt, List.getElem?_eq_getElem hp, hu, ite_true], ?_⟩
    simp only [isUnchanged, Bool.and_eq_true] at hu
    have he : above.focusOf.entries[p] = (n, t) :=
      Prod.ext (sound.2 _ _ hu.2) (sound.1 _ _ hu.1)
    rw [up_meaning, closed_unchanged (by rw [List.getElem?_eq_getElem hp, he])]
  · simp only [closeOver, entryAt, List.getElem?_eq_getElem hp, hu]
    rfl

theorem agrees_up {key : N → K} {same : Identity K N A} (sound : same.Sound)
    {z : CodeZipper K N A} (h : z.Good key) :
    Agrees key (up key same z) (Zipper.up z.meaning) := by
  cases z with
  | atTop t => exact agrees_none key
  | under t above p n =>
    obtain ⟨entry, -, keep, make, good, mean⟩ :=
      s27_branches N A K key same t above p n sound h
    rw [← mean]
    show Agrees key (some (closeOver key same t ⟨above, p, n⟩)) _
    cases hu : isUnchanged same t ⟨above, p, n⟩ entry with
    | true =>
      obtain ⟨e, m⟩ := keep hu
      rw [e]
      exact agrees_some h.1 (Option.some.inj (m.trans mean.symm))
    | false => rw [make hu]; exact agrees_some good rfl

omit [DecidableEq K] in
theorem crumbs_length (z : CodeZipper K N A) : z.crumbs.length = z.depth := by
  induction z with
  | atTop t => rfl
  | under t above p n ih => simp [crumbs, depth, ih]

/-- The last zipper on the way up is that at the top. -/
theorem loop_top {key : N → K} {same : Nat → Identity K N A} (sound : ∀ i, (same i).Sound)
    (steps i : Nat) {z : CodeZipper K N A} (h : z.Good key) (enough : z.depth ≤ steps) :
    let step := fun state : Nat × CodeZipper K N A =>
      (up key (same state.1) state.2).map fun y => (y, (state.1 + 1, y))
    let last := ((loop step steps (i, z)).getLast?).getD z
    last.Good key ∧ last.meaning = z.meaning.top := by
  intro step
  induction steps generalizing i z with
  | zero =>
    cases z with
    | atTop t => exact ⟨h, rfl⟩
    | under t above p n => simp [depth] at enough
  | succ steps ih =>
    obtain ⟨good, mean⟩ := agrees_up (sound i) h
    simp only [loop, step]
    cases e : up key (same i) z with
    | none =>
      rw [e] at mean
      cases z with
      | atTop t => exact ⟨h, rfl⟩
      | under t above p n => cases mean
    | some y =>
      rw [e] at mean
      have hy : y.depth + 1 = z.depth := by
        rw [← crumbs_length, ← crumbs_length]
        cases z with
        | atTop t => cases mean
        | under t above p n =>
          have := congrArg Zipper.crumbs (Option.some.inj mean)
          simp only [meaning] at this
          simp [this, crumbs]
      obtain ⟨h1, h2⟩ := ih (i + 1) (good y e) (by omega)
      have hr : y.meaning.root = z.meaning.root := up_root mean.symm
      simp only [Option.map_some, List.getLast?_cons, Option.getD_some]
      refine ⟨h1, h2.trans ?_⟩
      rw [Zipper.top, Zipper.top, hr]

omit [DecidableEq K] in
theorem loop_places (steps : Nat) {z : CodeZipper K N A} (enough : z.depth ≤ steps) :
    (placesOf steps z).map Place.name = z.crumbs.map Crumb.name := by
  induction steps generalizing z with
  | zero =>
    cases z with
    | atTop t => rfl
    | under t above p n => simp [depth] at enough
  | succ steps ih =>
    cases z with
    | atTop t => rfl
    | under t above p n =>
      have := ih (z := above) (by simpa [depth] using enough)
      exact congrArg (n :: ·) this

/-! ### The edits -/

theorem faultOf_any {key : N → K} {t : CodeTree K N A} (h : t.Good key) (n : N) :
    faultOf key n (fun _ => true) t = none ↔ key n ∉ keys key t.entries := by
  rw [← indexOfKey_none h, faultOf]
  cases e : indexOfKey key n t with
  | none => simp
  | some i =>
    rw [indexOfKey_some h, keys_at] at e
    cases e' : t.entries[i]? with
    | none => rw [e'] at e; cases e
    | some _ => simp [entryAt, e']

/-- `rename` refuses exactly a key that is at another position. -/
theorem faultOf_other {key : N → K} {t : CodeTree K N A} (h : t.Good key) (n : N) (p : Nat) :
    faultOf key n (fun i => i != p) t = none ↔
      ∀ i : Nat, (keys key t.entries)[i]? = some (key n) → i = p := by
  rw [faultOf]
  cases e : indexOfKey key n t with
  | none =>
    rw [indexOfKey_none h] at e
    simp only [Option.bind_none, true_iff]
    exact fun i hi => absurd (List.mem_of_getElem? hi) e
  | some j =>
    rw [indexOfKey_some h] at e
    have one : (∀ i : Nat, (keys key t.entries)[i]? = some (key n) → i = p) ↔ j = p :=
      ⟨fun f => f j e, fun hj i hi => hj ▸ (nodup_iff_at _).1 (good_nodup h) i j _ hi e⟩
    rw [one]
    rw [keys_at] at e
    cases e' : t.entries[j]? with
    | none => rw [e'] at e; cases e
    | some _ => by_cases hj : j = p <;> simp [entryAt, e', hj]

omit [DecidableEq K] in
/-- The siblings of the focus are the entries at the other positions. -/
theorem free_iff (key : N → K) (es : List (N × CodeTree K N A)) (p : Nat) (k : K) :
    (∀ i : Nat, (keys key es)[i]? = some k → i = p) ↔
      k ∉ keys key (meaningKids (es.take p) ++ meaningKids (es.drop (p + 1))) := by
  rw [← meaningKids_append, keys_meaning, ← List.eraseIdx_eq_take_drop_succ]
  have : keys key (es.eraseIdx p) = (keys key es).eraseIdx p := by
    simp [keys, names, List.eraseIdx_eq_take_drop_succ, List.map_take, List.map_drop]
  rw [this, List.mem_eraseIdx_iff_getElem?]
  constructor
  · rintro h ⟨i, hne, hi⟩
    exact hne (h i hi)
  · intro h i hi
    exact Classical.byContradiction fun hne => h ⟨i, hne, hi⟩

theorem agrees_insert [DecidableEq N] {key : N → K} {z : CodeZipper K N A} (h : z.Good key)
    (n : N) {t : CodeTree K N A} (ht : t.Good key) :
    Agrees key (insert key n t z) (insertFree key n t.meaning z.meaning) := by
  have hf := good_focus h
  have hc : z.meaning.focus.children = meaningKids z.focusOf.entries := children_meaning _
  have hk := faultOf_any hf n
  simp only [CodeZipper.insert, insertFree, hc, keys_meaning]
  cases e : faultOf key n (fun _ => true) z.focusOf with
  | some _ =>
    rw [e] at hk
    simp only [reduceCtorEq, false_iff, Decidable.not_not] at hk
    simp only [hk, ite_true]
    exact agrees_none key
  | none =>
    have free := hk.1 e
    have free' : n ∉ names (meaningKids z.focusOf.entries) :=
      not_mem_names (key := key) (by rw [keys_meaning]; exact free)
    simp only [free, ite_false, Zipper.insert, hc, free']
    refine agrees_some (good_replace h (addEntry_good (e := (n, t)) hf ht free)) ?_
    rw [meaning_replace, addEntry, meaning_eq]
    simp only [makeChecked, sealTree, CodeTree.value, CodeTree.entries, meaningKids_append,
      meaningKids, meaning, value_meaning]

theorem agrees_remove {key : N → K} {z : CodeZipper K N A} (h : z.Good key) :
    Agrees key (remove key z) (Zipper.remove z.meaning) := by
  cases z with
  | atTop t => exact agrees_none key
  | under t above p n =>
    refine agrees_some (good_replace h.1 (dropEntry_good (good_focus h.1) p)) ?_
    rw [meaning_replace, dropEntry_meaning]

theorem agrees_rename [DecidableEq N] {key : N → K} {z : CodeZipper K N A} (h : z.Good key)
    (n : N) : Agrees key (rename key n z) (renameFree key n z.meaning) := by
  cases z with
  | atTop t => exact agrees_none key
  | under t above p old =>
    have hk := faultOf_other (good_focus h.1) n p
    have hs := free_iff key above.focusOf.entries p (key n)
    simp only [rename, placeOf, Option.bind_some, renamed, renameFree, meaning, crumbs]
    cases e : faultOf key n (fun i => i != p) above.focusOf with
    | some _ =>
      rw [e, hs] at hk
      simp only [reduceCtorEq, false_iff, Decidable.not_not] at hk
      simp only [hk, ite_true]
      exact agrees_none key
    | none =>
      have free := hs.1 (hk.1 e)
      have free' := not_mem_names free
      rw [names_append] at free'
      simp only [free, ite_false, Zipper.rename, free']
      exact agrees_some ⟨h.1, h.2.1, h.2.2.1, hk.1 e⟩ rfl

theorem s27 : S27.{u, v, w} := by
  intro N A K _ _ key isSame same
  refine ⟨fun t h => agrees_some h rfl, fun z h => ⟨agrees_down same h, agrees_enter h,
    fun i => children_at z i ▸ agrees_enter h i, fun _ sound => agrees_up sound h,
    fun ns => agrees_follow same ns h, fun f => ?_, fun t ht => ?_,
    fun n t ht => agrees_insert h n ht, agrees_remove h, agrees_rename h,
    fun tests steps sound enough => ?_⟩⟩
  · refine agrees_some (good_replace h (setValue_good (good_focus h) _)) ?_
    rw [edit, meaning_replace, Zipper.edit]
    simp only [meaning, value_meaning, children_meaning]
    obtain ⟨a, es, index, m⟩ := z.focusOf
    simp only [setValue, CodeTree.meaning, CodeTree.value, CodeTree.entries]
  · exact agrees_some (good_replace h ht) (meaning_replace t z)
  · obtain ⟨good, mean⟩ := loop_top sound steps 0 h enough
    refine ⟨agrees_some good mean, good_focus good, congrArg Zipper.focus mean, ?_⟩
    rw [segments, loop_places steps enough]
    rfl

theorem s27_free : S27_free.{u, v, w} := by
  intro N A K _ _ key n t z
  constructor
  · simp only [insertFree]
    split
    · simp [*]
    · rename_i h
      simp [h, Zipper.insert, not_mem_names h]
  · obtain ⟨t, cs⟩ := z
    cases cs with
    | nil => simp [renameFree]
    | cons c cs =>
      simp only [renameFree]
      split
      · rename_i h
        simp [h]
      · rename_i h
        have h' := not_mem_names h
        rw [names_append] at h'
        simp [h, Zipper.rename, h']

/-! ## The property is the exact one -/

/-- `down` goes to an entry, whatever `isSame` says. -/
theorem down_good {key : N → K} {isSame : N → N → Bool} {n : N} {z y : CodeZipper K N A}
    (h : z.Good key) (e : down key isSame n z = some y) : y.Good key := by
  obtain ⟨i, -, e⟩ := Option.bind_eq_some_iff.1 e
  exact (agrees_enter h i).1 y e

theorem follow_good {key : N → K} {isSame : N → N → Bool} {ns : List N} {z y : CodeZipper K N A}
    (h : z.Good key) (e : follow key isSame ns z = some y) : y.Good key := by
  suffices all : ∀ (ns : List N) (r : Option (CodeZipper K N A)), (∀ x, r = some x → x.Good key) →
      ∀ y, ns.foldl (fun reached n => reached.bind (down key isSame n)) r = some y →
        y.Good key from
    all ns (some z) (fun x hx => Option.some.inj hx ▸ h) y e
  intro ns
  induction ns with
  | nil => exact fun r hr => hr
  | cons n ns ih =>
    intro r hr
    refine ih _ fun x hx => ?_
    obtain ⟨x', hx', e⟩ := Option.bind_eq_some_iff.1 hx
    exact down_good (hr x' hx') e

theorem s27_exact : S27_exact.{u, v, w} := by
  intro N A K _ key isSame z
  constructor
  · intro made
    induction made with
    | atTop h => exact h
    | down _ e h => exact down_good h e
    | enter _ e h => exact (agrees_enter h _).1 _ e
    | children _ e h =>
      obtain ⟨i, hi⟩ := List.mem_iff_getElem?.1 e
      exact (agrees_enter h i).1 _ (children_at _ i ▸ hi)
    | up _ sound e h => exact (agrees_up sound h).1 _ e
    | follow _ e h => exact follow_good h e
    | edit _ h => exact good_replace h (setValue_good (good_focus h) _)
    | replace _ ht h => exact good_replace h ht
    | insert _ ht e h => classical exact (agrees_insert h _ ht).1 _ e
    | remove _ e h => exact (agrees_remove h).1 _ e
    | rename _ e h => classical exact (agrees_rename h _).1 _ e
  · intro h
    induction z with
    | atTop t => exact .atTop h
    | under t above p n ih =>
      obtain ⟨ha, ht, hp, free⟩ := h
      have entered : enter p above = some (within above above.focusOf.entries[p] p) := by
        rw [enter, entryAt, List.getElem?_eq_getElem hp]; rfl
      refine .rename (.replace (.enter (ih ha) entered) ht) (n := n) ?_
      have := (faultOf_other (good_focus ha) n p).2 free
      simp only [rename, replace, within, sealZipper, placeOf, Option.bind_some, renamed, this]
      rfl

/-! ## The trees to start from -/

/-- No key comes again later exactly if the keys are apart. -/
theorem makeTree_eq (key : N → K) (a : A) (es : List (N × CodeTree K N A)) :
    makeTree key a es = if (keys key es).Nodup then some (makeChecked key a es) else none := by
  have h : (es.zipIdx.any fun p => (positionsOf key es).get (key p.1.1) != some p.2) = false ↔
      (keys key es).Nodup := by
    rw [List.any_eq_false]
    constructor
    · intro h
      refine (nodup_iff_at _).2 fun i j k hi hj => ?_
      have at_ : ∀ i : Nat, (keys key es)[i]? = some k →
          (positionsOf key es).get k = some i := by
        intro i hi
        rw [keys_at] at hi
        cases e : es[i]? with
        | none => rw [e] at hi; cases hi
        | some p =>
          rw [e] at hi
          have hk : key p.1 = k := Option.some.inj hi
          have := h (p, i) (List.mem_iff_getElem?.2 ⟨i, by simp [e]⟩)
          simpa [hk] using this
      exact Option.some.inj ((at_ i hi).symm.trans (at_ j hj))
    · intro nodup p hp
      have hi : es[p.2]? = some p.1 := by
        simpa using List.mem_zipIdx_iff_getElem?.1 hp
      have := (indexes_positionsOf nodup (key p.1.1) p.2).2 (by rw [keys_at, hi]; rfl)
      simp [this]
  simp only [makeTree]
  by_cases nodup : (keys key es).Nodup
  · simp only [h.2 nodup, nodup, ite_true]; rfl
  · have : (es.zipIdx.any fun p => (positionsOf key es).get (key p.1.1) != some p.2) = true :=
      by
      rw [← Bool.not_eq_false]; exact fun e => nodup (h.1 e)
    simp only [this, nodup, ite_true, ite_false]

mutual
/-- The tree of the code for a tree of the model, made from below. -/
def encode (key : N → K) : Tree N A → CodeTree K N A
  | .node a ks => makeChecked key a (encodeKids key ks)
def encodeKids (key : N → K) : List (N × Tree N A) → List (N × CodeTree K N A)
  | [] => []
  | (n, t) :: ks => (n, encode key t) :: encodeKids key ks
end

mutual
theorem encode_meaning (key : N → K) : (t : Tree N A) → (encode key t).meaning = t
  | .node a ks => by
    rw [encode, meaning_eq]
    exact congrArg (Tree.node a) (encodeKids_meaning key ks)
theorem encodeKids_meaning (key : N → K) :
    (ks : List (N × Tree N A)) → meaningKids (encodeKids key ks) = ks
  | [] => rfl
  | (n, t) :: ks => by
    rw [encodeKids, meaningKids, encode_meaning key t, encodeKids_meaning key ks]
end

mutual
theorem encode_good (key : N → K) : (t : Tree N A) → t.KeyWF key → (encode key t).Good key
  | .node a ks => fun h => by
    rw [Tree.KeyWF] at h
    rw [encode]
    refine good_makeChecked ?_ ((goodKids_mem _ _).1 (encodeKids_good key ks h.2))
    rw [← keys_meaning, encodeKids_meaning]
    exact h.1
theorem encodeKids_good (key : N → K) :
    (ks : List (N × Tree N A)) → KeyWFKids key ks → GoodKids key (encodeKids key ks)
  | [] => fun _ => trivial
  | (_, t) :: ks => fun h => ⟨encode_good key t h.1, encodeKids_good key ks h.2⟩
end

theorem s27_start : S27_start.{u, v, w} := by
  intro N A K _ key
  refine ⟨fun a es h => ?_, fun t => ⟨fun h => ⟨_, encode_good key t h, encode_meaning key t⟩, ?_⟩⟩
  · rw [makeTree_eq]
    split
    · rename_i nodup
      refine ⟨by simp [nodup], fun t e => ?_⟩
      rw [← Option.some.inj e]
      exact ⟨good_makeChecked nodup h, meaning_eq _⟩
    · rename_i nodup
      exact ⟨by simp [nodup], nofun⟩
  · rintro ⟨c, h, rfl⟩
    exact tree_keyWF key c h

end Hodos.Structure
