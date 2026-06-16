USE VocabularyFlashcardDB;
GO

IF OBJECT_ID(N'dbo.GameResults', N'U') IS NULL
BEGIN
    CREATE TABLE dbo.GameResults (
        GameResultId INT IDENTITY(1,1) PRIMARY KEY,
        UserId INT NOT NULL CONSTRAINT FK_GameResults_Users FOREIGN KEY REFERENCES dbo.Users(UserId),
        SetId INT NULL CONSTRAINT FK_GameResults_Sets FOREIGN KEY REFERENCES dbo.FlashcardSets(SetId) ON DELETE SET NULL,
        GameType NVARCHAR(50) NOT NULL CHECK (GameType IN (N'matching', N'sentence_order')),
        Score INT NOT NULL DEFAULT 0,
        TotalQuestions INT NOT NULL DEFAULT 0,
        CorrectAnswers INT NOT NULL DEFAULT 0,
        WrongAnswers INT NOT NULL DEFAULT 0,
        TimeSpentSeconds INT NOT NULL DEFAULT 0,
        PlayedAt DATETIME NOT NULL DEFAULT GETDATE()
    );
END
GO

DECLARE @CurrentSetForeignKey SYSNAME;
SELECT TOP (1) @CurrentSetForeignKey=fk.name
FROM sys.foreign_keys fk
JOIN sys.foreign_key_columns fkc ON fkc.constraint_object_id=fk.object_id
JOIN sys.columns c ON c.object_id=fkc.parent_object_id AND c.column_id=fkc.parent_column_id
WHERE fk.parent_object_id=OBJECT_ID(N'dbo.GameResults') AND c.name=N'SetId'
  AND fk.delete_referential_action<>1;

IF @CurrentSetForeignKey IS NOT NULL
BEGIN
    DECLARE @DropSetForeignKeySql NVARCHAR(MAX);
    SET @DropSetForeignKeySql =
        N'ALTER TABLE dbo.GameResults DROP CONSTRAINT ' + QUOTENAME(@CurrentSetForeignKey);
    EXEC sys.sp_executesql @DropSetForeignKeySql;

    ALTER TABLE dbo.GameResults WITH CHECK
      ADD CONSTRAINT FK_GameResults_Sets FOREIGN KEY(SetId)
      REFERENCES dbo.FlashcardSets(SetId) ON DELETE SET NULL;
END
GO

IF NOT EXISTS (
    SELECT 1 FROM sys.indexes
    WHERE name=N'IX_GameResults_User_PlayedAt'
      AND object_id=OBJECT_ID(N'dbo.GameResults')
)
BEGIN
    CREATE INDEX IX_GameResults_User_PlayedAt
    ON dbo.GameResults(UserId, PlayedAt DESC);
END
GO
