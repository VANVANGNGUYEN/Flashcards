IF DB_ID(N'VocabularyFlashcardDB') IS NULL
BEGIN
    CREATE DATABASE VocabularyFlashcardDB;
    PRINT N'Tạo database VocabularyFlashcardDB thành công';
END
ELSE
BEGIN
    PRINT N'Database VocabularyFlashcardDB đã tồn tại';
END
GO
