-- Ensure existing public sets are visible without admin approval.
-- Private sets are not changed.

UPDATE flashcardsets
SET approvalstatus = 'Approved',
    rejectionreason = NULL
WHERE ispublic = true
  AND ishidden = false
  AND approvalstatus = 'Pending';
