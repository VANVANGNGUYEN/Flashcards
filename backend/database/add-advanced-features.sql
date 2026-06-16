USE VocabularyFlashcardDB;
GO

IF COL_LENGTH(N'dbo.FlashcardSets', N'CloneFromSetId') IS NULL
BEGIN
    ALTER TABLE dbo.FlashcardSets ADD CloneFromSetId INT NULL;
END
GO

IF EXISTS (
    SELECT 1 FROM sys.foreign_keys
    WHERE name = N'FK_FlashcardSets_CloneFrom'
      AND parent_object_id = OBJECT_ID(N'dbo.FlashcardSets')
)
BEGIN
    ALTER TABLE dbo.FlashcardSets DROP CONSTRAINT FK_FlashcardSets_CloneFrom;
END
GO

IF COL_LENGTH(N'dbo.Users', N'AvatarUrl') IS NULL
BEGIN
    ALTER TABLE dbo.Users ADD AvatarUrl NVARCHAR(500) NULL;
END
GO

IF OBJECT_ID(N'dbo.UserPoints', N'U') IS NULL
BEGIN
    CREATE TABLE dbo.UserPoints (
        UserPointId INT IDENTITY(1,1) PRIMARY KEY,
        UserId INT NOT NULL UNIQUE
          CONSTRAINT FK_UserPoints_Users FOREIGN KEY REFERENCES dbo.Users(UserId),
        TotalPoints INT NOT NULL DEFAULT 0,
        StudyPoints INT NOT NULL DEFAULT 0,
        QuizPoints INT NOT NULL DEFAULT 0,
        GamePoints INT NOT NULL DEFAULT 0,
        StreakBonus INT NOT NULL DEFAULT 0,
        UpdatedAt DATETIME NOT NULL DEFAULT GETDATE()
    );
END
GO

IF OBJECT_ID(N'dbo.UserCardNotes', N'U') IS NULL
BEGIN
    CREATE TABLE dbo.UserCardNotes (
        NoteId INT IDENTITY(1,1) PRIMARY KEY,
        UserId INT NOT NULL
          CONSTRAINT FK_UserCardNotes_Users FOREIGN KEY REFERENCES dbo.Users(UserId),
        CardId INT NOT NULL
          CONSTRAINT FK_UserCardNotes_Cards FOREIGN KEY REFERENCES dbo.Flashcards(CardId) ON DELETE CASCADE,
        NoteContent NVARCHAR(1000) NOT NULL,
        CreatedAt DATETIME NOT NULL DEFAULT GETDATE(),
        UpdatedAt DATETIME NOT NULL DEFAULT GETDATE(),
        CONSTRAINT UQ_UserCardNotes_User_Card UNIQUE(UserId, CardId)
    );
END
GO

IF OBJECT_ID(N'dbo.GameResults', N'U') IS NULL
BEGIN
    CREATE TABLE dbo.GameResults (
        GameResultId INT IDENTITY(1,1) PRIMARY KEY,
        UserId INT NOT NULL FOREIGN KEY REFERENCES dbo.Users(UserId),
        SetId INT NULL FOREIGN KEY REFERENCES dbo.FlashcardSets(SetId) ON DELETE SET NULL,
        GameType NVARCHAR(50) NOT NULL,
        Score INT NOT NULL DEFAULT 0,
        TotalQuestions INT NOT NULL DEFAULT 0,
        CorrectAnswers INT NOT NULL DEFAULT 0,
        WrongAnswers INT NOT NULL DEFAULT 0,
        TimeSpentSeconds INT NOT NULL DEFAULT 0,
        PlayedAt DATETIME NOT NULL DEFAULT GETDATE()
    );
END
GO

DECLARE @GameTypeConstraint SYSNAME;
SELECT TOP (1) @GameTypeConstraint = checkConstraint.name
FROM sys.check_constraints AS checkConstraint
JOIN sys.columns AS columnInfo
  ON columnInfo.object_id = checkConstraint.parent_object_id
WHERE checkConstraint.parent_object_id = OBJECT_ID(N'dbo.GameResults')
  AND columnInfo.name = N'GameType'
  AND checkConstraint.definition LIKE N'%GameType%';

IF @GameTypeConstraint IS NOT NULL
BEGIN
    DECLARE @DropGameTypeConstraintSql NVARCHAR(MAX);
    SET @DropGameTypeConstraintSql =
      N'ALTER TABLE dbo.GameResults DROP CONSTRAINT ' + QUOTENAME(@GameTypeConstraint);
    EXEC sys.sp_executesql @DropGameTypeConstraintSql;
END
GO

IF NOT EXISTS (
    SELECT 1 FROM sys.check_constraints
    WHERE name = N'CK_GameResults_GameType'
      AND parent_object_id = OBJECT_ID(N'dbo.GameResults')
)
BEGIN
    ALTER TABLE dbo.GameResults ADD CONSTRAINT CK_GameResults_GameType
    CHECK (GameType IN (
      N'matching', N'sentence_order', N'fill_blank', N'listening_typing'
    ));
END
GO

IF OBJECT_ID(N'dbo.ImportLogs', N'U') IS NULL
BEGIN
    CREATE TABLE dbo.ImportLogs (
        ImportLogId INT IDENTITY(1,1) PRIMARY KEY,
        UserId INT NOT NULL
          CONSTRAINT FK_ImportLogs_Users FOREIGN KEY REFERENCES dbo.Users(UserId),
        SetId INT NOT NULL
          CONSTRAINT FK_ImportLogs_Sets FOREIGN KEY REFERENCES dbo.FlashcardSets(SetId) ON DELETE CASCADE,
        FileName NVARCHAR(255) NULL,
        TotalRows INT NOT NULL DEFAULT 0,
        SuccessRows INT NOT NULL DEFAULT 0,
        FailedRows INT NOT NULL DEFAULT 0,
        CreatedAt DATETIME NOT NULL DEFAULT GETDATE()
    );
END
GO

IF NOT EXISTS (
    SELECT 1 FROM sys.indexes
    WHERE name = N'IX_UserPoints_TotalPoints'
      AND object_id = OBJECT_ID(N'dbo.UserPoints')
)
    CREATE INDEX IX_UserPoints_TotalPoints ON dbo.UserPoints(TotalPoints DESC);
GO

IF NOT EXISTS (
    SELECT 1 FROM sys.indexes
    WHERE name = N'IX_ImportLogs_User_CreatedAt'
      AND object_id = OBJECT_ID(N'dbo.ImportLogs')
)
    CREATE INDEX IX_ImportLogs_User_CreatedAt ON dbo.ImportLogs(UserId, CreatedAt DESC);
GO
