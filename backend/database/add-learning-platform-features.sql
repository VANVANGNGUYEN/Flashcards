USE VocabularyFlashcardDB;
GO

IF OBJECT_ID(N'dbo.GeneratedFlashcardSessions',N'U') IS NULL
CREATE TABLE dbo.GeneratedFlashcardSessions(
  SessionId INT IDENTITY PRIMARY KEY,
  UserId INT NOT NULL FOREIGN KEY REFERENCES dbo.Users(UserId),
  SourceText NVARCHAR(MAX) NOT NULL,
  TargetSetId INT NULL FOREIGN KEY REFERENCES dbo.FlashcardSets(SetId),
  TotalWords INT NOT NULL DEFAULT 0,
  SelectedWords INT NOT NULL DEFAULT 0,
  CreatedCards INT NOT NULL DEFAULT 0,
  CreatedAt DATETIME NOT NULL DEFAULT GETDATE()
);
GO

IF OBJECT_ID(N'dbo.GeneratedFlashcardCandidates',N'U') IS NULL
CREATE TABLE dbo.GeneratedFlashcardCandidates(
  CandidateId INT IDENTITY PRIMARY KEY,
  SessionId INT NOT NULL FOREIGN KEY REFERENCES dbo.GeneratedFlashcardSessions(SessionId) ON DELETE CASCADE,
  Word NVARCHAR(200) NOT NULL,
  SuggestedDefinition NVARCHAR(500) NULL,
  ExampleSentence NVARCHAR(1000) NULL,
  ExampleMeaning NVARCHAR(1000) NULL,
  PartOfSpeech NVARCHAR(50) NULL,
  IsSelected BIT NOT NULL DEFAULT 0,
  CreatedAt DATETIME NOT NULL DEFAULT GETDATE()
);
GO

IF OBJECT_ID(N'dbo.Badges',N'U') IS NULL
CREATE TABLE dbo.Badges(
  BadgeId INT IDENTITY PRIMARY KEY,
  BadgeCode NVARCHAR(100) NOT NULL UNIQUE,
  BadgeName NVARCHAR(200) NOT NULL,
  Description NVARCHAR(500) NULL,
  Icon NVARCHAR(50) NULL,
  ConditionType NVARCHAR(100) NOT NULL,
  ConditionValue INT NOT NULL DEFAULT 0,
  CreatedAt DATETIME NOT NULL DEFAULT GETDATE()
);
GO

IF OBJECT_ID(N'dbo.UserBadges',N'U') IS NULL
CREATE TABLE dbo.UserBadges(
  UserBadgeId INT IDENTITY PRIMARY KEY,
  UserId INT NOT NULL FOREIGN KEY REFERENCES dbo.Users(UserId),
  BadgeId INT NOT NULL FOREIGN KEY REFERENCES dbo.Badges(BadgeId),
  EarnedAt DATETIME NOT NULL DEFAULT GETDATE(),
  CONSTRAINT UQ_UserBadges_User_Badge UNIQUE(UserId,BadgeId)
);
GO

IF OBJECT_ID(N'dbo.DailyMissions',N'U') IS NULL
CREATE TABLE dbo.DailyMissions(
  MissionId INT IDENTITY PRIMARY KEY,
  MissionCode NVARCHAR(100) NOT NULL UNIQUE,
  MissionName NVARCHAR(200) NOT NULL,
  Description NVARCHAR(500) NULL,
  MissionType NVARCHAR(100) NOT NULL,
  TargetValue INT NOT NULL DEFAULT 1,
  RewardPoints INT NOT NULL DEFAULT 0,
  IsActive BIT NOT NULL DEFAULT 1,
  CreatedAt DATETIME NOT NULL DEFAULT GETDATE()
);
GO

IF OBJECT_ID(N'dbo.UserMissionProgress',N'U') IS NULL
CREATE TABLE dbo.UserMissionProgress(
  ProgressId INT IDENTITY PRIMARY KEY,
  UserId INT NOT NULL FOREIGN KEY REFERENCES dbo.Users(UserId),
  MissionId INT NOT NULL FOREIGN KEY REFERENCES dbo.DailyMissions(MissionId),
  MissionDate DATE NOT NULL,
  CurrentValue INT NOT NULL DEFAULT 0,
  TargetValue INT NOT NULL DEFAULT 1,
  IsCompleted BIT NOT NULL DEFAULT 0,
  CompletedAt DATETIME NULL,
  CreatedAt DATETIME NOT NULL DEFAULT GETDATE(),
  UpdatedAt DATETIME NOT NULL DEFAULT GETDATE(),
  CONSTRAINT UQ_UserMissionProgress_User_Mission_Date UNIQUE(UserId,MissionId,MissionDate)
);
GO

IF OBJECT_ID(N'dbo.StudyGroups',N'U') IS NULL
CREATE TABLE dbo.StudyGroups(
  GroupId INT IDENTITY PRIMARY KEY,
  OwnerUserId INT NOT NULL FOREIGN KEY REFERENCES dbo.Users(UserId),
  GroupName NVARCHAR(200) NOT NULL,
  Description NVARCHAR(1000) NULL,
  GroupCode NVARCHAR(20) NOT NULL UNIQUE,
  IsPublic BIT NOT NULL DEFAULT 0,
  CreatedAt DATETIME NOT NULL DEFAULT GETDATE()
);
GO

IF OBJECT_ID(N'dbo.StudyGroupMembers',N'U') IS NULL
CREATE TABLE dbo.StudyGroupMembers(
  MemberId INT IDENTITY PRIMARY KEY,
  GroupId INT NOT NULL FOREIGN KEY REFERENCES dbo.StudyGroups(GroupId) ON DELETE CASCADE,
  UserId INT NOT NULL FOREIGN KEY REFERENCES dbo.Users(UserId),
  Role NVARCHAR(20) NOT NULL DEFAULT N'Member',
  Status NVARCHAR(20) NOT NULL DEFAULT N'Active',
  JoinedAt DATETIME NOT NULL DEFAULT GETDATE(),
  CONSTRAINT UQ_StudyGroupMembers_Group_User UNIQUE(GroupId,UserId)
);
GO

IF OBJECT_ID(N'dbo.StudyGroupSets',N'U') IS NULL
CREATE TABLE dbo.StudyGroupSets(
  GroupSetId INT IDENTITY PRIMARY KEY,
  GroupId INT NOT NULL FOREIGN KEY REFERENCES dbo.StudyGroups(GroupId) ON DELETE CASCADE,
  SetId INT NOT NULL FOREIGN KEY REFERENCES dbo.FlashcardSets(SetId),
  AddedByUserId INT NOT NULL FOREIGN KEY REFERENCES dbo.Users(UserId),
  CreatedAt DATETIME NOT NULL DEFAULT GETDATE(),
  CONSTRAINT UQ_StudyGroupSets_Group_Set UNIQUE(GroupId,SetId)
);
GO

IF OBJECT_ID(N'dbo.GroupAssignments',N'U') IS NULL
CREATE TABLE dbo.GroupAssignments(
  AssignmentId INT IDENTITY PRIMARY KEY,
  GroupId INT NOT NULL FOREIGN KEY REFERENCES dbo.StudyGroups(GroupId) ON DELETE CASCADE,
  SetId INT NOT NULL FOREIGN KEY REFERENCES dbo.FlashcardSets(SetId),
  CreatedByUserId INT NOT NULL FOREIGN KEY REFERENCES dbo.Users(UserId),
  Title NVARCHAR(200) NOT NULL,
  Description NVARCHAR(1000) NULL,
  DueDate DATETIME NULL,
  RequiredQuizScore INT NOT NULL DEFAULT 0,
  CreatedAt DATETIME NOT NULL DEFAULT GETDATE()
);
GO

IF OBJECT_ID(N'dbo.GroupAssignmentProgress',N'U') IS NULL
CREATE TABLE dbo.GroupAssignmentProgress(
  AssignmentProgressId INT IDENTITY PRIMARY KEY,
  AssignmentId INT NOT NULL FOREIGN KEY REFERENCES dbo.GroupAssignments(AssignmentId) ON DELETE CASCADE,
  UserId INT NOT NULL FOREIGN KEY REFERENCES dbo.Users(UserId),
  Status NVARCHAR(20) NOT NULL DEFAULT N'NotStarted',
  BestQuizScore INT NOT NULL DEFAULT 0,
  CardsStudied INT NOT NULL DEFAULT 0,
  CompletedAt DATETIME NULL,
  UpdatedAt DATETIME NOT NULL DEFAULT GETDATE(),
  CONSTRAINT UQ_GroupAssignmentProgress_Assignment_User UNIQUE(AssignmentId,UserId)
);
GO

IF OBJECT_ID(N'dbo.LearningReports',N'U') IS NULL
CREATE TABLE dbo.LearningReports(
  ReportId INT IDENTITY PRIMARY KEY,
  UserId INT NOT NULL FOREIGN KEY REFERENCES dbo.Users(UserId),
  ReportType NVARCHAR(20) NOT NULL,
  StartDate DATE NOT NULL,
  EndDate DATE NOT NULL,
  TotalCardsStudied INT NOT NULL DEFAULT 0,
  TotalReviews INT NOT NULL DEFAULT 0,
  TotalQuizzes INT NOT NULL DEFAULT 0,
  TotalGames INT NOT NULL DEFAULT 0,
  AverageQuizScore FLOAT NOT NULL DEFAULT 0,
  DifficultCardsCount INT NOT NULL DEFAULT 0,
  StreakDays INT NOT NULL DEFAULT 0,
  GeneratedAt DATETIME NOT NULL DEFAULT GETDATE(),
  CONSTRAINT UQ_LearningReports_User_Type_Range UNIQUE(UserId,ReportType,StartDate,EndDate)
);
GO

MERGE dbo.Badges AS target
USING (VALUES
 (N'streak_3',N'Học 3 ngày liên tiếp',N'Duy trì streak học tập 3 ngày.',N'🔥',N'streak_days',3),
 (N'streak_7',N'Học 7 ngày liên tiếp',N'Duy trì streak học tập 7 ngày.',N'🔥',N'streak_days',7),
 (N'cards_50',N'Học 50 từ',N'Hoàn thành học 50 flashcard.',N'📚',N'cards_learned',50),
 (N'cards_100',N'Học 100 từ',N'Hoàn thành học 100 flashcard.',N'📚',N'cards_learned',100),
 (N'quiz_90',N'Quiz đạt 90 điểm',N'Đạt ít nhất 90 điểm trong một bài quiz.',N'🎯',N'quiz_score',90),
 (N'games_10',N'Chơi 10 game',N'Hoàn thành 10 lượt chơi.',N'🎮',N'games_played',10),
 (N'sets_5',N'Tạo 5 list',N'Tạo 5 bộ từ vựng.',N'📝',N'sets_created',5),
 (N'missions_7',N'Hoàn thành 7 nhiệm vụ',N'Hoàn thành 7 nhiệm vụ hằng ngày.',N'✅',N'missions_completed',7)
) AS source(BadgeCode,BadgeName,Description,Icon,ConditionType,ConditionValue)
ON target.BadgeCode=source.BadgeCode
WHEN NOT MATCHED THEN INSERT(BadgeCode,BadgeName,Description,Icon,ConditionType,ConditionValue)
VALUES(source.BadgeCode,source.BadgeName,source.Description,source.Icon,source.ConditionType,source.ConditionValue);
GO

MERGE dbo.DailyMissions AS target
USING (VALUES
 (N'study_10',N'Học 10 từ mới',N'Hoàn thành một lượt học có ít nhất 10 thẻ.',N'study_cards',10,20),
 (N'review_15',N'Ôn 15 từ',N'Ôn lại 15 flashcard trong ngày.',N'review_cards',15,20),
 (N'quiz_1',N'Hoàn thành 1 quiz',N'Làm ít nhất một bài quiz.',N'complete_quiz',1,25),
 (N'game_1',N'Chơi 1 game',N'Hoàn thành một lượt chơi từ vựng.',N'play_game',1,15),
 (N'create_3',N'Tạo 3 flashcard mới',N'Thêm 3 flashcard vào bộ từ của bạn.',N'create_cards',3,30)
) AS source(MissionCode,MissionName,Description,MissionType,TargetValue,RewardPoints)
ON target.MissionCode=source.MissionCode
WHEN NOT MATCHED THEN INSERT(MissionCode,MissionName,Description,MissionType,TargetValue,RewardPoints)
VALUES(source.MissionCode,source.MissionName,source.Description,source.MissionType,source.TargetValue,source.RewardPoints);
GO
