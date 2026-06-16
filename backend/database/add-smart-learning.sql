USE VocabularyFlashcardDB;
GO

IF OBJECT_ID(N'dbo.UserCardMemory', N'U') IS NULL
BEGIN
    CREATE TABLE dbo.UserCardMemory (
        MemoryId INT IDENTITY(1,1) PRIMARY KEY,
        UserId INT NOT NULL FOREIGN KEY REFERENCES dbo.Users(UserId),
        CardId INT NOT NULL FOREIGN KEY REFERENCES dbo.Flashcards(CardId) ON DELETE CASCADE,
        RememberLevel INT NOT NULL DEFAULT 0 CHECK (RememberLevel BETWEEN 0 AND 4),
        CorrectCount INT NOT NULL DEFAULT 0,
        WrongCount INT NOT NULL DEFAULT 0,
        LastReviewedAt DATETIME NULL,
        NextReviewAt DATETIME NULL,
        IsDifficult BIT NOT NULL DEFAULT 0,
        CreatedAt DATETIME NOT NULL DEFAULT GETDATE(),
        UpdatedAt DATETIME NOT NULL DEFAULT GETDATE(),
        CONSTRAINT UQ_UserCardMemory_User_Card UNIQUE (UserId, CardId)
    );
END
GO

IF OBJECT_ID(N'dbo.StudyStreaks', N'U') IS NULL
BEGIN
    CREATE TABLE dbo.StudyStreaks (
        StreakId INT IDENTITY(1,1) PRIMARY KEY,
        UserId INT NOT NULL UNIQUE FOREIGN KEY REFERENCES dbo.Users(UserId),
        CurrentStreak INT NOT NULL DEFAULT 0,
        LongestStreak INT NOT NULL DEFAULT 0,
        LastStudyDate DATE NULL,
        UpdatedAt DATETIME NOT NULL DEFAULT GETDATE()
    );
END
GO

IF OBJECT_ID(N'dbo.LearningGoals', N'U') IS NULL
BEGIN
    CREATE TABLE dbo.LearningGoals (
        GoalId INT IDENTITY(1,1) PRIMARY KEY,
        UserId INT NOT NULL UNIQUE FOREIGN KEY REFERENCES dbo.Users(UserId),
        DailyNewCardsTarget INT NOT NULL DEFAULT 10,
        DailyReviewTarget INT NOT NULL DEFAULT 20,
        DailyQuizTarget INT NOT NULL DEFAULT 1,
        CreatedAt DATETIME NOT NULL DEFAULT GETDATE(),
        UpdatedAt DATETIME NOT NULL DEFAULT GETDATE()
    );
END
GO

IF OBJECT_ID(N'dbo.DailyLearningStats', N'U') IS NULL
BEGIN
    CREATE TABLE dbo.DailyLearningStats (
        StatId INT IDENTITY(1,1) PRIMARY KEY,
        UserId INT NOT NULL FOREIGN KEY REFERENCES dbo.Users(UserId),
        StudyDate DATE NOT NULL,
        NewCardsStudied INT NOT NULL DEFAULT 0,
        ReviewCardsStudied INT NOT NULL DEFAULT 0,
        QuizCompleted INT NOT NULL DEFAULT 0,
        RememberedCards INT NOT NULL DEFAULT 0,
        DifficultCards INT NOT NULL DEFAULT 0,
        CreatedAt DATETIME NOT NULL DEFAULT GETDATE(),
        UpdatedAt DATETIME NOT NULL DEFAULT GETDATE(),
        CONSTRAINT UQ_DailyLearningStats_User_Date UNIQUE (UserId, StudyDate)
    );
END
GO

IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name = N'IX_UserCardMemory_Review' AND object_id = OBJECT_ID(N'dbo.UserCardMemory'))
    CREATE INDEX IX_UserCardMemory_Review ON dbo.UserCardMemory(UserId, NextReviewAt, IsDifficult);
GO
