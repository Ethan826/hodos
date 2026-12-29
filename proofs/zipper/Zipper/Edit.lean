import Zipper.Navigate

/-! S11, S12, and S13: what an edit changes, and what it keeps. -/

namespace Hodos
open Zipper

universe u v
variable {N : Type u} {A : Type v}

/-- `subtreeAt` does not depend on the crumbs above. -/
theorem follow_focus [DecidableEq N] (q : List N) (t : Tree N A) (cs : List (Crumb N A)) :
    (follow q ⟨t, cs⟩).map focus = subtreeAt q t := by
  suffices h : ∀ (cs ds : List (Crumb N A)),
      (follow q ⟨t, cs⟩).map focus = (follow q ⟨t, ds⟩).map focus from h cs []
  induction q generalizing t with
  | nil => intro cs ds; rfl
  | cons n q ih =>
    intro cs ds
    simp only [follow, down]
    cases findChild n t.children with
    | none => rfl
    | some r => exact ih _ _ _

/-- The first child called `n`. -/
def childOf [DecidableEq N] (n : N) (ks : List (N × Tree N A)) : Option (Tree N A) :=
  (findChild n ks).map fun r => r.2.1

theorem subtreeAt_cons [DecidableEq N] (n : N) (q : List N) (t : Tree N A) :
    subtreeAt (n :: q) t = (childOf n t.children).bind (subtreeAt q) := by
  simp only [subtreeAt, follow, down, childOf]
  cases findChild n t.children with
  | none => rfl
  | some r => exact follow_focus q _ _

theorem childOf_cons [DecidableEq N] (n m : N) (t : Tree N A) (ks : List (N × Tree N A)) :
    childOf n ((m, t) :: ks) = if m = n then some t else childOf n ks := by
  simp only [childOf, findChild]
  split
  · rfl
  · rw [Option.map_map]; rfl

/-- Two lists that differ only in one tree give the same child, unless it is that one. -/
theorem childOf_plug [DecidableEq N] (n m : N) (s s' : Tree N A) (b a : List (N × Tree N A)) :
    childOf n (b ++ (m, s') :: a) = childOf n (b ++ (m, s) :: a) ∨
      (m = n ∧ childOf n (b ++ (m, s') :: a) = some s' ∧
        childOf n (b ++ (m, s) :: a) = some s) := by
  induction b with
  | nil =>
    simp only [List.nil_append, childOf_cons]
    by_cases e : m = n <;> simp [e]
  | cons p b ih =>
    obtain ⟨k, t⟩ := p
    simp only [List.cons_append, childOf_cons]
    by_cases e : k = n
    · simp [e]
    · simpa only [e, ite_false] using ih

/-- `s'` differs from `s` only at the path `p` and below it. -/
def Agree [DecidableEq N] (p : List N) (s s' : Tree N A) : Prop :=
  ∀ q, (¬ p <+: q → ¬ q <+: p → subtreeAt q s' = subtreeAt q s) ∧
    (q <+: p → q ≠ p → (subtreeAt q s').map Tree.label = (subtreeAt q s).map Tree.label)

theorem agree_nil [DecidableEq N] (s s' : Tree N A) : Agree [] s s' := fun _ =>
  ⟨fun h => absurd List.nil_prefix h, fun h h' => absurd (List.prefix_nil.1 h) h'⟩

theorem agree_plug [DecidableEq N] {p : List N} {s s' : Tree N A} (c : Crumb N A)
    (h : Agree p s s') : Agree (c.name :: p) (plug c s) (plug c s') := by
  intro q
  cases q with
  | nil =>
    refine ⟨fun _ h' => absurd List.nil_prefix h', fun _ _ => ?_⟩
    simp [subtreeAt, follow, plug, Tree.label, Tree.value, Tree.children, names]
  | cons n q =>
    simp only [subtreeAt_cons]
    rcases childOf_plug n c.name s s' c.before c.after with e | ⟨e, e1, e2⟩
    · simp only [plug, Tree.children, e, implies_true, and_self]
    · subst e
      simp only [plug, Tree.children, e1, e2, Option.bind_some, List.cons_prefix_cons,
        true_and, ne_eq, List.cons.injEq]
      exact h q

theorem agree_rebuild [DecidableEq N] {p : List N} {s s' : Tree N A} (cs : List (Crumb N A))
    (h : Agree p s s') :
    Agree ((cs.map Crumb.name).reverse ++ p) (rebuild s cs) (rebuild s' cs) := by
  induction cs generalizing p s s' with
  | nil => exact h
  | cons c cs ih =>
    have := ih (agree_plug c h)
    simpa only [rebuild, List.map_cons, List.reverse_cons, List.append_assoc,
      List.cons_append, List.nil_append] using this

theorem agree_replace [DecidableEq N] (t : Tree N A) (z : Zipper N A) :
    Agree z.path z.root (replace t z).root := by
  have := agree_rebuild z.crumbs (agree_nil z.focus t)
  rwa [List.append_nil] at this

theorem s11_noWF : S11_noWF.{u, v} := fun _ _ _ t z q => agree_replace t z q

theorem s11 : S11.{u, v} := by
  intro N A _ t z wf
  refine ⟨fun q => (agree_replace t z q).1, fun r => ?_, fun q hq hne =>
    ⟨?_, (agree_replace t z q).2 hq hne⟩⟩
  · have h : focusAt z.path (replace t z) = some (replace t z) :=
      focusAt_path (z := replace t z) (show Fresh z from fresh_of_wf wf)
    simp only [focusAt, top] at h
    simp only [subtreeAt, follow_append, h, Option.bind_some]
    exact follow_focus r t z.crumbs
  · obtain ⟨r, hr⟩ := hq
    have h := focusAt_path (fresh_of_wf wf)
    simp only [focusAt, top, ← hr, follow_append, Option.bind_eq_some_iff] at h
    obtain ⟨y, hy, -⟩ := h
    simp [subtreeAt, hy]

/-- The first sentence of S11 in draft 1 is false for the root of a tree. -/
theorem s11_draft1_refuted : ¬ S11_draft1.{0, 0} := by
  intro h
  have := (h Nat Nat (.node 5 []) ⟨.node 1 [], [⟨7, 0, [], []⟩]⟩ (by decide)).1 [] (by decide)
  revert this
  decide

/-! S12 -/

theorem wf_plug_iff (c : Crumb N A) (t : Tree N A) : (plug c t).WF ↔
    (names c.before ++ c.name :: names c.after).Nodup ∧
      (∀ p ∈ c.before ++ c.after, p.2.WF) ∧ t.WF := by
  rw [plug, wf_node, names_append]
  simp only [names, List.map_cons, List.mem_append, List.mem_cons]
  constructor
  · rintro ⟨h1, h2⟩
    exact ⟨h1, fun p hp => h2 p (hp.elim Or.inl fun h => Or.inr (Or.inr h)),
      h2 (c.name, t) (Or.inr (Or.inl rfl))⟩
  · rintro ⟨h1, h2, h3⟩
    refine ⟨h1, ?_⟩
    rintro p (hp | rfl | hp)
    · exact h2 p (Or.inl hp)
    · exact h3
    · exact h2 p (Or.inr hp)

/-- A well-formed tree in the hole keeps the whole well formed. -/
theorem wf_rebuild {t t' : Tree N A} {cs : List (Crumb N A)} (h : (rebuild t cs).WF)
    (h' : t'.WF) : (rebuild t' cs).WF := by
  induction cs generalizing t t' with
  | nil => exact h'
  | cons c cs ih =>
    have hp := (wf_plug_iff c t).1 (wf_of_rebuild (t := plug c t) (cs := cs) h)
    exact ih (t := plug c t) h ((wf_plug_iff c t').2 ⟨hp.1, hp.2.1, h'⟩)

theorem s12 : S12.{u, v} := by
  intro N A _ n t z y wf
  obtain ⟨foc, cs⟩ := z
  have wfoc : foc.WF := wf_of_rebuild (cs := cs) wf
  refine ⟨fun ht h => ?_, fun h => ?_, fun h => ?_, fun ht => wf_rebuild (t := foc) wf ht⟩
  · simp only [Zipper.insert] at h
    split at h
    · cases h
    · rename_i hn
      simp only [Option.some.injEq] at h
      subst h
      refine wf_rebuild (t := foc) wf ?_
      obtain ⟨a, ks⟩ := foc
      obtain ⟨h1, h2⟩ := (wf_node a ks).1 wfoc
      simp only [Tree.children] at hn ⊢
      refine (wf_node _ _).2 ⟨?_, ?_⟩
      · rw [names_append, List.nodup_append]
        refine ⟨h1, by simp [names], ?_⟩
        intro m hm k hk e
        simp only [names, List.map_cons, List.map_nil, List.mem_singleton] at hk
        subst hk e
        exact hn hm
      · intro p hp
        simp only [List.mem_append, List.mem_singleton] at hp
        rcases hp with hp | rfl
        · exact h2 p hp
        · exact ht
  · cases cs with
    | nil => simp [remove] at h
    | cons c cs =>
      simp only [remove, Option.some.injEq] at h
      subst h
      have hp := (wf_plug_iff c foc).1 (wf_of_rebuild (t := plug c foc) (cs := cs) wf)
      refine wf_rebuild (t := plug c foc) (cs := cs) wf ((wf_node _ _).2 ⟨?_, hp.2.1⟩)
      rw [names_append]
      exact hp.1.sublist (List.Sublist.append_left (List.sublist_cons_self _ _) _)
  · cases cs with
    | nil => simp [rename] at h
    | cons c cs =>
      simp only [rename] at h
      split at h
      · cases h
      · rename_i hn
        simp only [Option.some.injEq] at h
        subst h
        have hp := (wf_plug_iff c foc).1 (wf_of_rebuild (t := plug c foc) (cs := cs) wf)
        refine wf_rebuild (t := plug c foc) (cs := cs) wf
          ((wf_plug_iff { c with name := n } foc).2 ⟨?_, hp.2⟩)
        simp only [List.mem_append, not_or] at hn
        have hd := hp.1
        rw [List.nodup_append, List.nodup_cons] at hd ⊢
        refine ⟨hd.1, ⟨hn.2, hd.2.1.2⟩, ?_⟩
        intro a ha b hb e
        subst e
        cases hb with
        | head => exact hn.1 ha
        | tail _ hb => exact hd.2.2 a ha a (List.mem_cons_of_mem _ hb) rfl

theorem s13 : S13.{u, v} := by
  intro N A _ n t z y h
  obtain ⟨⟨a, ks⟩, cs⟩ := z
  simp only [Zipper.insert, Tree.children, Tree.value] at h
  by_cases hn : n ∈ names ks
  · simp [hn] at h
  · simp only [hn, ite_false, Option.some.injEq] at h
    subst h
    have e := down_plug ⟨n, a, ks, []⟩ t cs hn
    simp only [plug] at e
    rw [e]
    simp only [bind, Option.bind_some, remove, List.append_nil]

end Hodos
