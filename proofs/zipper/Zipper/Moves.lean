import Zipper.Statements

/-! S1 to S6: the moves, and the monoid of normal forms. -/

namespace Hodos
open Zipper

universe u v
variable {N : Type u} {A : Type v}

theorem names_append {T : Type v} (xs ys : List (N × T)) :
    names (xs ++ ys) = names xs ++ names ys := by simp [names]

theorem findChild_some {T : Type v} [DecidableEq N] {n : N} {ks : List (N × T)}
    {b : List (N × T)} {t : T} {a : List (N × T)} (h : findChild n ks = some (b, t, a)) :
    ks = b ++ (n, t) :: a ∧ n ∉ names b := by
  induction ks generalizing b with
  | nil => simp [findChild] at h
  | cons p ks ih =>
    obtain ⟨m, s⟩ := p
    unfold findChild at h
    split at h
    · rename_i e
      simp only [Option.some.injEq, Prod.mk.injEq] at h
      obtain ⟨rfl, rfl, rfl⟩ := h
      simp [names, e]
    · rename_i e
      simp only [Option.map_eq_some_iff, Prod.mk.injEq] at h
      obtain ⟨⟨b', t', a'⟩, h', rfl, rfl, rfl⟩ := h
      obtain ⟨h1, h2⟩ := ih h'
      refine ⟨by rw [h1]; rfl, ?_⟩
      simp only [names, List.map_cons, List.mem_cons, not_or]
      exact ⟨fun e' => e e'.symm, h2⟩

theorem findChild_split {T : Type v} [DecidableEq N] {n : N} {b : List (N × T)} {t : T}
    {a : List (N × T)} (h : n ∉ names b) : findChild n (b ++ (n, t) :: a) = some (b, t, a) := by
  induction b with
  | nil => simp [findChild]
  | cons p b ih =>
    obtain ⟨m, s⟩ := p
    simp only [names, List.map_cons, List.mem_cons, not_or] at h
    have e : ¬ m = n := fun e => h.1 e.symm
    simp only [List.cons_append, findChild, e, ite_false]
    rw [ih h.2]; rfl

theorem down_some [DecidableEq N] {n : N} {z y : Zipper N A} (h : down n z = some y) :
    ∃ b t a, z.focus = .node z.focus.value (b ++ (n, t) :: a) ∧ n ∉ names b ∧
      y = ⟨t, ⟨n, z.focus.value, b, a⟩ :: z.crumbs⟩ := by
  simp only [down, Option.map_eq_some_iff] at h
  obtain ⟨⟨b, t, a⟩, h, rfl⟩ := h
  obtain ⟨h1, h2⟩ := findChild_some h
  refine ⟨b, t, a, ?_, h2, rfl⟩
  rw [← h1]
  cases z.focus; rfl

theorem down_plug [DecidableEq N] (c : Crumb N A) (t : Tree N A) (cs : List (Crumb N A))
    (h : c.name ∉ names c.before) : down c.name ⟨plug c t, cs⟩ = some ⟨t, c :: cs⟩ := by
  simp only [down, plug, Tree.children, findChild_split h, Tree.value, Option.map_some]

theorem s1 : S1.{u, v} := by
  intro N A _ n z y h
  obtain ⟨b, t, a, h1, -, rfl⟩ := down_some h
  obtain ⟨foc, cs⟩ := z
  simp only at h1
  simp only [up, plug, ← h1]

theorem wfKids_mem : (ks : List (N × Tree N A)) → (WFKids ks ↔ ∀ p ∈ ks, p.2.WF)
  | [] => by simp [WFKids]
  | (_, t) :: ks => by simp [WFKids, wfKids_mem ks]

theorem wf_node (a : A) (ks : List (N × Tree N A)) :
    (Tree.node a ks).WF ↔ (names ks).Nodup ∧ ∀ p ∈ ks, p.2.WF := by
  rw [Tree.WF, wfKids_mem]

theorem wf_of_plug {c : Crumb N A} {t : Tree N A} (h : (plug c t).WF) :
    t.WF ∧ c.name ∉ names c.before := by
  obtain ⟨h1, h2⟩ := (wf_node _ _).1 h
  refine ⟨h2 (c.name, t) (by simp), ?_⟩
  rw [names_append] at h1
  intro m
  exact (List.nodup_append.1 h1).2.2 _ m c.name (by simp [names]) rfl

theorem wf_of_rebuild {t : Tree N A} {cs : List (Crumb N A)} (h : (rebuild t cs).WF) :
    t.WF := by
  induction cs generalizing t with
  | nil => exact h
  | cons c cs ih => exact (wf_of_plug (ih h)).1

theorem s2 : S2.{u, v} := by
  intro N A _ n z y wf h hn
  obtain ⟨t, cs⟩ := z
  cases cs with
  | nil => simp [up] at h
  | cons c cs =>
    simp only [up, Option.some.injEq] at h
    subst h
    simp only [path, List.map_cons, List.reverse_cons, List.getLast?_append, List.getLast?_singleton,
      Option.some_or, Option.some.injEq] at hn
    subst hn
    exact down_plug c t cs (wf_of_plug (wf_of_rebuild (t := plug c t) (cs := cs) wf)).2

theorem up_root {z y : Zipper N A} (h : up z = some y) : y.root = z.root := by
  obtain ⟨t, cs⟩ := z
  cases cs with
  | nil => simp [up] at h
  | cons c cs =>
    simp only [up, Option.some.injEq] at h
    subst h; rfl

theorem up_path {z y : Zipper N A} (h : up z = some y) : y.path = z.path.dropLast := by
  obtain ⟨t, cs⟩ := z
  cases cs with
  | nil => simp [up] at h
  | cons c cs =>
    simp only [up, Option.some.injEq] at h
    subst h; simp [path]

theorem s3 : S3.{u, v} := by
  intro N A _ z y
  exact ⟨fun n h => (up_root (s1 N A n z y h)).symm, up_root⟩

theorem s4 : S4.{u, v} := by
  intro N A _ z y
  refine ⟨fun n h => ?_, up_path⟩
  obtain ⟨b, t, a, -, -, rfl⟩ := down_some h
  simp [path]

theorem follow_append [DecidableEq N] (xs ys : List N) (z : Zipper N A) :
    follow (xs ++ ys) z = (follow xs z).bind (follow ys) := by
  induction xs generalizing z with
  | nil => rfl
  | cons x xs ih =>
    simp only [List.cons_append, follow]
    cases down x z with
    | none => rfl
    | some w => exact ih w

theorem s5 : S5.{u, v} := by
  intro N A _ z
  refine ⟨rfl, fun n => ?_, fun xs ys => follow_append xs ys z⟩
  simp only [follow]
  cases down n z <;> rfl

/-- Both cases of `·` in one formula. -/
theorem mul_eq (a b : Nav N) : a.mul b =
    ⟨a.ups + (b.ups - a.names.length), a.names.take (a.names.length - b.ups) ++ b.names⟩ := by
  unfold Nav.mul
  split
  · rename_i h
    rw [Nat.sub_eq_zero_of_le h, Nat.add_zero]
  · rename_i h
    have e : a.names.length - b.ups = 0 := by omega
    rw [e, List.take_zero, List.nil_append]

theorem s6a : S6a.{u} := by
  intro N ⟨i, xs⟩ ⟨j, ys⟩ ⟨k, zs⟩
  refine ⟨?_, ?_, ?_⟩
  · simp only [mul_eq, List.length_append, List.length_take, Nav.mk.injEq]
    refine ⟨by omega, ?_⟩
    rw [List.take_append, List.take_take, List.length_take, List.append_assoc]
    congr 2
    · omega
    · congr 1; omega
  · simp [mul_eq, Nav.one]
  · simp [mul_eq, Nav.one]

theorem ups_add (j k : Nat) (z : Zipper N A) : ups (j + k) z = (ups j z).bind (ups k) := by
  induction j generalizing z with
  | zero => simp [ups]
  | succ j ih =>
    rw [Nat.succ_add]
    simp only [ups]
    cases up z with
    | none => rfl
    | some w => exact ih w

theorem ups_follow [DecidableEq N] {xs : List N} {z y : Zipper N A} (h : follow xs z = some y) :
    ups xs.length y = some z := by
  induction xs generalizing z with
  | nil => simp only [follow, Option.some.injEq] at h; subst h; rfl
  | cons x xs ih =>
    simp only [follow, Option.bind_eq_some_iff] at h
    obtain ⟨w, h1, h2⟩ := h
    rw [List.length_cons, ups_add, ih h2]
    simp only [Option.bind_some, ups, s1 _ _ _ _ _ h1]

theorem s6b : S6b.{u, v} := by
  intro N A _ ⟨i, xs⟩ ⟨j, ys⟩ z y x h1 h2
  simp only [go, Option.bind_eq_some_iff] at h1 h2
  obtain ⟨z', hz, hy⟩ := h1
  obtain ⟨y', hy', hx⟩ := h2
  simp only [Nav.mul]
  split
  · rename_i hj
    rw [← List.take_append_drop (xs.length - j) xs, follow_append,
      Option.bind_eq_some_iff] at hy
    obtain ⟨m, hm, hd⟩ := hy
    have hu := ups_follow hd
    rw [List.length_drop, Nat.sub_sub_self hj, hy', Option.some.injEq] at hu
    subst hu
    simp only [go, hz, Option.bind_some, follow_append, hm, hx]
  · rename_i hj
    have e : j = xs.length + (j - xs.length) := by omega
    rw [e, ups_add, ups_follow hy, Option.bind_some] at hy'
    simp only [go, ups_add, hz, Option.bind_some, hy', hx]

/-- Down to a name that is missing, and then up. -/
theorem s6c : S6c := by
  intro h
  obtain ⟨y, h1, -⟩ := h Nat Nat ⟨0, [7]⟩ ⟨1, []⟩ ⟨.node 0 [], []⟩ ⟨.node 0 [], []⟩
    (by decide) (by decide)
  have e : go ⟨0, [7]⟩ (⟨.node 0 [], []⟩ : Zipper Nat Nat) = none := by decide
  rw [e] at h1
  cases h1

end Hodos
