-- Make existing public sets visible immediately in Explore.
-- This preserves private sets and only updates public sets that were waiting for approval.

UPDATE flashcardsets
SET approvalstatus = 'Approved',
    rejectionreason = NULL
WHERE ispublic = true
  AND ishidden = false
  AND approvalstatus = 'Pending';
