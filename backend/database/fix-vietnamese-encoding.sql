USE VocabularyFlashcardDB;
GO

IF COL_LENGTH(N'dbo.Flashcards', N'ExampleMeaning') IS NULL
BEGIN
    ALTER TABLE dbo.Flashcards
    ADD ExampleMeaning NVARCHAR(1000) NULL;
END
GO

IF EXISTS (
    SELECT 1
    FROM INFORMATION_SCHEMA.COLUMNS
    WHERE TABLE_SCHEMA = N'dbo'
      AND TABLE_NAME = N'Flashcards'
      AND COLUMN_NAME = N'ExampleMeaning'
      AND DATA_TYPE <> N'nvarchar'
)
BEGIN
    ALTER TABLE dbo.Flashcards
    ALTER COLUMN ExampleMeaning NVARCHAR(1000) NULL;
END
GO
