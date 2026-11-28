/-!
保存の定義です。`src/framework/store.ts` の `create`、`update`、`remove` と同じ規則を、
件数と文字数の上限なしで証明します。このファイルが通っても、TypeScript 側が同じとは限りません。
-/

structure Memo where
  id : String
  title : String
  body : String
  updatedAt : Nat
  deriving Repr

def create (memos : List Memo) (memo : Memo) : List Memo :=
  memo :: memos

def updateOne (id title body : String) (updatedAt : Nat) (memo : Memo) : Memo :=
  if memo.id = id then { id := memo.id, title, body, updatedAt } else memo

def update (memos : List Memo) (id title body : String) (updatedAt : Nat) : List Memo :=
  memos.map (updateOne id title body updatedAt)

def remove (memos : List Memo) (ids : List String) : List Memo :=
  memos.filter fun memo => !ids.contains memo.id

theorem create_head (memos : List Memo) (memo : Memo) : (create memos memo).head? = some memo := by
  rfl

theorem create_rest (memos : List Memo) (memo : Memo) : (create memos memo).tail = memos := by
  rfl

theorem updateOne_skip {memo : Memo} {id title body : String} {updatedAt : Nat} (h : memo.id ≠ id) :
    updateOne id title body updatedAt memo = memo := by
  simp [updateOne, h]

theorem updateOne_hit {memo : Memo} {title body : String} {updatedAt : Nat} :
    updateOne memo.id title body updatedAt memo = { id := memo.id, title, body, updatedAt } := by
  simp [updateOne]

theorem updateOne_id (id title body : String) (updatedAt : Nat) (memo : Memo) :
    (updateOne id title body updatedAt memo).id = memo.id := by
  simp [updateOne]
  split <;> rfl

theorem update_ids (memos : List Memo) (id title body : String) (updatedAt : Nat) :
    (update memos id title body updatedAt).map (·.id) = memos.map (·.id) := by
  induction memos with
  | nil => simp [update]
  | cons _ _ _ => simp [update, updateOne_id]

theorem update_keeps {memos : List Memo} {id title body : String} {updatedAt : Nat} {memo : Memo}
    (hm : memo ∈ memos) (h : memo.id ≠ id) : memo ∈ update memos id title body updatedAt := by
  induction memos with
  | nil => cases hm
  | cons head tail ih =>
    simp [update, List.mem_cons] at hm ⊢
    cases hm with
    | inl heq =>
      subst heq
      exact Or.inl (Eq.symm (updateOne_skip h))
    | inr htail =>
      exact Or.inr ⟨memo, htail, updateOne_skip h⟩

theorem update_replaces {memos : List Memo} {title body : String} {updatedAt : Nat} {memo : Memo}
    (hm : memo ∈ memos) :
    { id := memo.id, title, body, updatedAt } ∈ update memos memo.id title body updatedAt := by
  induction memos with
  | nil => cases hm
  | cons head tail ih =>
    simp [update, List.mem_cons] at hm ⊢
    cases hm with
    | inl heq =>
      subst heq
      exact Or.inl (Eq.symm updateOne_hit)
    | inr htail =>
      exact Or.inr ⟨memo, htail, updateOne_hit⟩

theorem update_absent {memos : List Memo} {id title body : String} {updatedAt : Nat}
    (h : ∀ memo ∈ memos, memo.id ≠ id) : update memos id title body updatedAt = memos := by
  induction memos with
  | nil => rfl
  | cons head tail ih =>
    have hhead : head.id ≠ id := h head (by simp)
    have htail : ∀ memo ∈ tail, memo.id ≠ id := fun memo hm => h memo (by simp [hm])
    simp [update, updateOne, hhead]
    exact ih htail

theorem remove_iff {memos : List Memo} {ids : List String} {memo : Memo} :
    memo ∈ remove memos ids ↔ memo ∈ memos ∧ ids.contains memo.id = false := by
  simp [remove, List.mem_filter]

theorem remove_empty (memos : List Memo) : remove memos [] = memos := by
  simp [remove]

theorem remove_sublist (memos : List Memo) (ids : List String) : (remove memos ids).Sublist memos := by
  induction memos with
  | nil => simp [remove]
  | cons head tail ih =>
    unfold remove
    simp only [List.filter]
    cases ids.contains head.id <;> simp
