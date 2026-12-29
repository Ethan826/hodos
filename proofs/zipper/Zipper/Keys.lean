import Zipper.CodeStatements
import Zipper.Edit
import Zipper.TraversalOrder

/-! S21: names with a key. -/

namespace Hodos
open Zipper

universe u v w x
variable {N : Type u} {A : Type v} {K : Type w}

/-! ## A tree with its names replaced by their keys -/

mutual
def Tree.rekey (key : N → K) : Tree N A → Tree K A
  | .node a ks => .node a (rekeyKids key ks)
def rekeyKids (key : N → K) : List (N × Tree N A) → List (K × Tree K A)
  | [] => []
  | (n, t) :: ks => (key n, t.rekey key) :: rekeyKids key ks
end

theorem names_rekey (key : N → K) (ks : List (N × Tree N A)) :
    names (rekeyKids key ks) = keys key ks := by
  induction ks with
  | nil => rfl
  | cons p ks ih =>
    obtain ⟨n, t⟩ := p
    simp only [names, keys, rekeyKids, List.map_cons] at ih ⊢
    rw [ih]

theorem rekeyKids_append (key : N → K) (xs ys : List (N × Tree N A)) :
    rekeyKids key (xs ++ ys) = rekeyKids key xs ++ rekeyKids key ys := by
  induction xs with
  | nil => rfl
  | cons p xs ih =>
    obtain ⟨n, t⟩ := p
    simp only [List.cons_append, rekeyKids, ih]

mutual
/-- Key-`WF` is the `WF` of the model, for the keys as names. -/
theorem keyWF_iff (key : N → K) : (t : Tree N A) → (t.KeyWF key ↔ (t.rekey key).WF)
  | .node a ks => by
    simp only [Tree.KeyWF, Tree.rekey, Tree.WF, names_rekey, keyWFKids_iff key ks]
theorem keyWFKids_iff (key : N → K) :
    (ks : List (N × Tree N A)) → (KeyWFKids key ks ↔ WFKids (rekeyKids key ks))
  | [] => Iff.rfl
  | (n, t) :: ks => by
    simp only [KeyWFKids, rekeyKids, WFKids, keyWF_iff key t, keyWFKids_iff key ks]
end

mutual
theorem wf_of_keyWF (key : N → K) : (t : Tree N A) → t.KeyWF key → t.WF
  | .node a ks => fun h => by
    simp only [Tree.KeyWF] at h
    simp only [Tree.WF]
    exact ⟨h.1.of_map key fun _ _ hn e => hn (congrArg key e), wfKids_of_keyWF key ks h.2⟩
theorem wfKids_of_keyWF (key : N → K) :
    (ks : List (N × Tree N A)) → KeyWFKids key ks → WFKids ks
  | [] => fun _ => trivial
  | (_, t) :: ks => fun h => ⟨wf_of_keyWF key t h.1, wfKids_of_keyWF key ks h.2⟩
end

def rekeyCrumb (key : N → K) (c : Crumb N A) : Crumb K A :=
  ⟨key c.name, c.value, rekeyKids key c.before, rekeyKids key c.after⟩

def Zipper.rekey (key : N → K) (z : Zipper N A) : Zipper K A :=
  ⟨z.focus.rekey key, z.crumbs.map (rekeyCrumb key)⟩

theorem root_rekey (key : N → K) (z : Zipper N A) : (z.rekey key).root = z.root.rekey key := by
  obtain ⟨t, cs⟩ := z
  simp only [root, Zipper.rekey]
  induction cs generalizing t with
  | nil => rfl
  | cons c cs ih =>
    simp only [List.map_cons, rebuild]
    rw [← ih]
    simp only [plug, rekeyCrumb, Tree.rekey, rekeyKids_append, rekeyKids]

theorem zipper_keyWF_iff (key : N → K) (z : Zipper N A) : z.KeyWF key ↔ (z.rekey key).WF := by
  rw [Zipper.KeyWF, Zipper.WF, root_rekey, keyWF_iff]

/-! ## The index of a key -/

variable [DecidableEq K]

theorem positionOfKey_some {T : Type v} {key : N → K} {k : K} {ks : List (N × T)} {i : Nat}
    (h : positionOfKey key k ks = some i) : ∃ b m t r, ks = b ++ (m, t) :: r ∧
      b.length = i ∧ key m = k := by
  induction ks generalizing i with
  | nil => simp [positionOfKey] at h
  | cons p ks ih =>
    obtain ⟨m, t⟩ := p
    simp only [positionOfKey] at h
    cases e : positionOfKey key k ks with
    | some j =>
      simp only [e, Option.some.injEq] at h
      obtain ⟨b, m', t', r, rfl, hb, hk⟩ := ih e
      exact ⟨(m, t) :: b, m', t', r, rfl, by simp [hb, h], hk⟩
    | none =>
      simp only [e] at h
      split at h
      · rename_i hk
        exact ⟨[], m, t, ks, rfl, by simpa using h, hk⟩
      · cases h

theorem positionOfKey_none {T : Type v} {key : N → K} {k : K} {ks : List (N × T)} :
    positionOfKey key k ks = none ↔ k ∉ keys key ks := by
  induction ks with
  | nil => simp [positionOfKey, keys, names]
  | cons p ks ih =>
    obtain ⟨m, t⟩ := p
    simp only [positionOfKey, keys, names, List.map_cons, List.mem_cons, not_or] at ih ⊢
    cases e : positionOfKey key k ks with
    | some j =>
      simp only [e, reduceCtorEq, false_iff] at ih
      simp only [reduceCtorEq, false_iff]
      exact fun h => ih h.2
    | none =>
      simp only [e, true_iff] at ih
      by_cases hk : key m = k
      · simp [hk]
      · simp only [hk, ite_false, true_iff]
        exact ⟨fun e => hk e.symm, ih⟩

omit [DecidableEq K] in
theorem keys_split {T : Type v} (key : N → K) (b : List (N × T)) (m : N) (t : T)
    (r : List (N × T)) : keys key (b ++ (m, t) :: r) = keys key b ++ key m :: keys key r := by
  simp [keys, names]

/-! ## `down` -/

theorem s21_down : S21_down.{u, v, w} := by
  intro N A K _ _ key isSame n z same wf
  obtain ⟨⟨a, ks⟩, cs⟩ := z
  have nodup : (keys key ks).Nodup := by
    have h := (keyWF_iff key _).1 wf
    rw [← root_rekey] at h
    have h := (wf_node _ _).1 (wf_of_rebuild h)
    rw [names_rekey] at h
    exact h.1
  simp only [downByKey, down, Tree.children]
  cases e : positionOfKey key (key n) ks with
  | none =>
    have hn : n ∉ names ks := fun h =>
      positionOfKey_none.1 e (List.mem_map.2 ⟨n, h, rfl⟩)
    cases f : findChild n ks with
    | none => rfl
    | some r =>
      obtain ⟨b, t, r⟩ := r
      exact absurd (by rw [(findChild_some f).1]; simp [names]) hn
  | some i =>
    obtain ⟨b, m, t, r, rfl, rfl, hk⟩ := positionOfKey_some e
    rw [keys_split, List.nodup_append] at nodup
    have at_i := at_split b (m, t) r rfl
    simp only [Option.bind_some, at_i.1]
    by_cases hs : isSame m n = true
    · obtain rfl := (same m n hk).1 hs
      have hb : m ∉ names b := fun h =>
        nodup.2.2 _ (List.mem_map.2 ⟨m, h, rfl⟩) _ List.mem_cons_self rfl
      simp only [hs, ite_true, findChild_split hb, downAt, Tree.children, at_i, Option.map_some,
        Tree.value]
    · have hm : m ≠ n := fun e => hs ((same m n hk).2 e)
      simp only [hs]
      cases f : findChild n (b ++ (m, t) :: r) with
      | none => rfl
      | some q =>
        exfalso
        obtain ⟨b', t', r'⟩ := q
        have hn : n ∈ names (b ++ (m, t) :: r) := by
          rw [(findChild_some f).1]; simp [names]
        rw [names_append, List.mem_append] at hn
        rcases hn with h | h
        · exact nodup.2.2 _ (List.mem_map.2 ⟨n, h, rfl⟩) _ List.mem_cons_self hk.symm
        rcases List.mem_cons.1 (show n ∈ m :: names r from h) with h | h
        · exact hm h.symm
        · exact (List.nodup_cons.1 nodup.2.1).1 (hk ▸ List.mem_map.2 ⟨n, h, rfl⟩)

/-! ## `insert` and `rename` -/

/-- With `old` apart from the siblings, another index means a sibling with the key. -/
theorem renameByKey_cons (key : N → K) (old n : N) (t : Tree N A) (c : Crumb N A)
    (cs : List (Crumb N A)) (h : key old ∉ keys key (c.before ++ c.after)) :
    renameByKey key old n ⟨t, c :: cs⟩ =
      if key n ∈ keys key (c.before ++ c.after) then none
      else some ⟨t, { c with name := n } :: cs⟩ := by
  have split : keys key (c.before ++ c.after) = keys key c.before ++ keys key c.after := by
    simp [keys, names]
  simp only [renameByKey]
  cases e : positionOfKey key (key n) (c.before ++ (old, t) :: c.after) with
  | none =>
    have hn := positionOfKey_none.1 e
    rw [keys_split, List.mem_append, List.mem_cons] at hn
    have hno : key n ∉ keys key (c.before ++ c.after) := by
      rw [split, List.mem_append]
      exact fun h => hn (h.elim Or.inl fun h => Or.inr (Or.inr h))
    simp only [hno, ite_false]
  | some i =>
    obtain ⟨b, m, t', r, hs, hi, hk⟩ := positionOfKey_some e
    by_cases p : i = c.before.length
    · have hp := List.append_inj hs (by rw [hi, p])
      have ho : old = m := congrArg Prod.fst (List.cons.inj hp.2).1
      rw [← hk, ← ho]
      simp [p, h]
    · have hm : key n ∈ keys key (c.before ++ c.after) := by
        have hget : (c.before ++ (old, t) :: c.after)[i]? = some (m, t') := by
          rw [hs, ← hi]; simp
        have hmem : (m, t') ∈ c.before ++ c.after := by
          by_cases l : i < c.before.length
          · rw [List.getElem?_append_left l] at hget
            exact List.mem_append_left _ (List.mem_of_getElem? hget)
          · rw [List.getElem?_append_right (by omega),
              show i - c.before.length = (i - c.before.length - 1) + 1 by omega,
              List.getElem?_cons_succ] at hget
            exact List.mem_append_right _ (List.mem_of_getElem? hget)
        exact hk ▸ List.mem_map.2 ⟨m, List.mem_map.2 ⟨_, hmem, rfl⟩, rfl⟩
      simp [p, hm]

theorem insertByKey_eq (key : N → K) (n : N) (t : Tree N A) (z : Zipper N A) :
    insertByKey key n t z = if key n ∈ keys key z.focus.children then none
      else some ⟨.node z.focus.value (z.focus.children ++ [(n, t)]), z.crumbs⟩ := by
  simp only [insertByKey]
  cases e : positionOfKey key (key n) z.focus.children with
  | none => simp [positionOfKey_none.1 e]
  | some i =>
    have : key n ∈ keys key z.focus.children := by
      apply Classical.byContradiction
      intro h
      rw [positionOfKey_none.2 h] at e
      cases e
    simp [this]

theorem s21_refuses : S21_refuses.{u, v, w} := by
  intro N A K _ key n old t z
  refine ⟨?_, ?_⟩
  · rw [insertByKey_eq]
    split <;> simp_all
  · intro c cs hc h
    obtain ⟨foc, crumbs⟩ := z
    simp only at hc
    subst hc
    rw [renameByKey_cons key old n foc c cs h]
    split <;> simp_all

omit [DecidableEq K] in
theorem not_mem_names {T : Type v} {key : N → K} {n : N} {ks : List (N × T)}
    (h : key n ∉ keys key ks) : n ∉ names ks := fun m => h (List.mem_map.2 ⟨n, m, rfl⟩)

theorem s21 : S21.{u, v, w} := by
  intro N A K _ _ key n t z y wf
  have wfk := (zipper_keyWF_iff key z).1 wf
  refine ⟨wf_of_keyWF key _ wf, fun h => ?_, fun old ho h => ?_⟩
  · rw [insertByKey_eq] at h
    split at h
    · cases h
    · rename_i hn
      refine ⟨by simp only [Zipper.insert, not_mem_names hn, ite_false, h], fun ht => ?_⟩
      simp only [Option.some.injEq] at h
      subst h
      rw [zipper_keyWF_iff]
      refine (s12 K A (key n) (t.rekey key) _ _ wfk).1 ((keyWF_iff key t).1 ht) ?_
      obtain ⟨⟨a, ks⟩, cs⟩ := z
      simp only [Tree.children] at hn
      simp only [Zipper.insert, Zipper.rekey, Tree.rekey, Tree.children, Tree.value, names_rekey,
        hn, ite_false, rekeyKids_append, rekeyKids]
  · obtain ⟨foc, cs⟩ := z
    cases cs with
    | nil => simp [renameByKey] at h
    | cons c cs =>
      rw [renameByKey_cons key old n foc c cs (ho c (by simp))] at h
      split at h
      · cases h
      · rename_i hn
        have hn' := not_mem_names hn
        rw [names_append] at hn'
        refine ⟨by simp only [rename, hn', ite_false, h], ?_⟩
        simp only [Option.some.injEq] at h
        subst h
        rw [zipper_keyWF_iff]
        refine (s12 K A (key n) (foc.rekey key) _ _ wfk).2.2.1 ?_
        have e : names (rekeyKids key c.before) ++ names (rekeyKids key c.after) =
            keys key (c.before ++ c.after) := by
          rw [names_rekey, names_rekey]; simp [keys, names]
        simp only [rename, Zipper.rekey, List.map_cons, rekeyCrumb, e, hn, ite_false]

end Hodos
