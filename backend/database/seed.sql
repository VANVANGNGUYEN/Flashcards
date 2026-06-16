USE VocabularyFlashcardDB;
GO

IF OBJECT_ID(N'GroupAssignmentProgress', N'U') IS NOT NULL DELETE FROM GroupAssignmentProgress;
IF OBJECT_ID(N'GroupAssignments', N'U') IS NOT NULL DELETE FROM GroupAssignments;
IF OBJECT_ID(N'StudyGroupSets', N'U') IS NOT NULL DELETE FROM StudyGroupSets;
IF OBJECT_ID(N'StudyGroupMembers', N'U') IS NOT NULL DELETE FROM StudyGroupMembers;
IF OBJECT_ID(N'StudyGroups', N'U') IS NOT NULL DELETE FROM StudyGroups;
IF OBJECT_ID(N'LearningReports', N'U') IS NOT NULL DELETE FROM LearningReports;
IF OBJECT_ID(N'UserMissionProgress', N'U') IS NOT NULL DELETE FROM UserMissionProgress;
IF OBJECT_ID(N'DailyMissions', N'U') IS NOT NULL DELETE FROM DailyMissions;
IF OBJECT_ID(N'UserBadges', N'U') IS NOT NULL DELETE FROM UserBadges;
IF OBJECT_ID(N'Badges', N'U') IS NOT NULL DELETE FROM Badges;
IF OBJECT_ID(N'GeneratedFlashcardCandidates', N'U') IS NOT NULL DELETE FROM GeneratedFlashcardCandidates;
IF OBJECT_ID(N'GeneratedFlashcardSessions', N'U') IS NOT NULL DELETE FROM GeneratedFlashcardSessions;
IF OBJECT_ID(N'PracticeTestDetails', N'U') IS NOT NULL DELETE FROM PracticeTestDetails;
IF OBJECT_ID(N'PracticeTests', N'U') IS NOT NULL DELETE FROM PracticeTests;
IF OBJECT_ID(N'SetRatings', N'U') IS NOT NULL DELETE FROM SetRatings;
IF OBJECT_ID(N'CardReports', N'U') IS NOT NULL DELETE FROM CardReports;
IF OBJECT_ID(N'Notifications', N'U') IS NOT NULL DELETE FROM Notifications;
IF OBJECT_ID(N'ExportLogs', N'U') IS NOT NULL DELETE FROM ExportLogs;
IF OBJECT_ID(N'ActivityLogs', N'U') IS NOT NULL DELETE FROM ActivityLogs;
IF OBJECT_ID(N'GameResults', N'U') IS NOT NULL DELETE FROM GameResults;
IF OBJECT_ID(N'DailyLearningStats', N'U') IS NOT NULL DELETE FROM DailyLearningStats;
IF OBJECT_ID(N'LearningGoals', N'U') IS NOT NULL DELETE FROM LearningGoals;
IF OBJECT_ID(N'StudyStreaks', N'U') IS NOT NULL DELETE FROM StudyStreaks;
IF OBJECT_ID(N'UserCardMemory', N'U') IS NOT NULL DELETE FROM UserCardMemory;
DELETE FROM Reports;
DELETE FROM Favorites;
DELETE FROM QuizResults;
DELETE FROM StudyProgress;
DELETE FROM Flashcards;
DELETE FROM FlashcardSets;
DELETE FROM Categories;
DELETE FROM Users;
IF OBJECT_ID(N'GroupAssignmentProgress', N'U') IS NOT NULL DBCC CHECKIDENT ('GroupAssignmentProgress', RESEED, 0);
IF OBJECT_ID(N'GroupAssignments', N'U') IS NOT NULL DBCC CHECKIDENT ('GroupAssignments', RESEED, 0);
IF OBJECT_ID(N'StudyGroupSets', N'U') IS NOT NULL DBCC CHECKIDENT ('StudyGroupSets', RESEED, 0);
IF OBJECT_ID(N'StudyGroupMembers', N'U') IS NOT NULL DBCC CHECKIDENT ('StudyGroupMembers', RESEED, 0);
IF OBJECT_ID(N'StudyGroups', N'U') IS NOT NULL DBCC CHECKIDENT ('StudyGroups', RESEED, 0);
IF OBJECT_ID(N'LearningReports', N'U') IS NOT NULL DBCC CHECKIDENT ('LearningReports', RESEED, 0);
IF OBJECT_ID(N'UserMissionProgress', N'U') IS NOT NULL DBCC CHECKIDENT ('UserMissionProgress', RESEED, 0);
IF OBJECT_ID(N'DailyMissions', N'U') IS NOT NULL DBCC CHECKIDENT ('DailyMissions', RESEED, 0);
IF OBJECT_ID(N'UserBadges', N'U') IS NOT NULL DBCC CHECKIDENT ('UserBadges', RESEED, 0);
IF OBJECT_ID(N'Badges', N'U') IS NOT NULL DBCC CHECKIDENT ('Badges', RESEED, 0);
IF OBJECT_ID(N'GeneratedFlashcardCandidates', N'U') IS NOT NULL DBCC CHECKIDENT ('GeneratedFlashcardCandidates', RESEED, 0);
IF OBJECT_ID(N'GeneratedFlashcardSessions', N'U') IS NOT NULL DBCC CHECKIDENT ('GeneratedFlashcardSessions', RESEED, 0);
IF OBJECT_ID(N'PracticeTestDetails', N'U') IS NOT NULL DBCC CHECKIDENT ('PracticeTestDetails', RESEED, 0);
IF OBJECT_ID(N'PracticeTests', N'U') IS NOT NULL DBCC CHECKIDENT ('PracticeTests', RESEED, 0);
IF OBJECT_ID(N'SetRatings', N'U') IS NOT NULL DBCC CHECKIDENT ('SetRatings', RESEED, 0);
IF OBJECT_ID(N'CardReports', N'U') IS NOT NULL DBCC CHECKIDENT ('CardReports', RESEED, 0);
IF OBJECT_ID(N'Notifications', N'U') IS NOT NULL DBCC CHECKIDENT ('Notifications', RESEED, 0);
IF OBJECT_ID(N'ExportLogs', N'U') IS NOT NULL DBCC CHECKIDENT ('ExportLogs', RESEED, 0);
IF OBJECT_ID(N'ActivityLogs', N'U') IS NOT NULL DBCC CHECKIDENT ('ActivityLogs', RESEED, 0);
DBCC CHECKIDENT ('Reports', RESEED, 0);
DBCC CHECKIDENT ('Favorites', RESEED, 0);
DBCC CHECKIDENT ('QuizResults', RESEED, 0);
DBCC CHECKIDENT ('StudyProgress', RESEED, 0);
DBCC CHECKIDENT ('Flashcards', RESEED, 0);
DBCC CHECKIDENT ('FlashcardSets', RESEED, 0);
DBCC CHECKIDENT ('Categories', RESEED, 0);
DBCC CHECKIDENT ('Users', RESEED, 0);
IF OBJECT_ID(N'GameResults', N'U') IS NOT NULL DBCC CHECKIDENT ('GameResults', RESEED, 0);
IF OBJECT_ID(N'DailyLearningStats', N'U') IS NOT NULL DBCC CHECKIDENT ('DailyLearningStats', RESEED, 0);
IF OBJECT_ID(N'LearningGoals', N'U') IS NOT NULL DBCC CHECKIDENT ('LearningGoals', RESEED, 0);
IF OBJECT_ID(N'StudyStreaks', N'U') IS NOT NULL DBCC CHECKIDENT ('StudyStreaks', RESEED, 0);
IF OBJECT_ID(N'UserCardMemory', N'U') IS NOT NULL DBCC CHECKIDENT ('UserCardMemory', RESEED, 0);
GO

-- Bcrypt hash của mật khẩu mẫu: 123456
DECLARE @PasswordHash NVARCHAR(255) = N'$2b$10$hFTwifT1RV3oRb4PguQbeeGgf9pvSeBULsRBObgcjF5cbcb1WY5qy';
INSERT INTO Users (FullName, Email, PasswordHash, Role) VALUES
(N'Quản trị viên', N'admin@gmail.com', @PasswordHash, N'Admin'),
(N'Nguyễn Minh Anh', N'user@gmail.com', @PasswordHash, N'User');

INSERT INTO Categories (CategoryName, Description) VALUES
(N'TOEIC', N'Từ vựng luyện thi TOEIC'),
(N'IELTS', N'Từ vựng luyện thi IELTS'),
(N'Giao tiếp', N'Tiếng Anh giao tiếp hằng ngày'),
(N'Công nghệ', N'Từ vựng trong lĩnh vực công nghệ'),
(N'Du lịch', N'Từ vựng dùng khi đi du lịch');

DECLARE @AdminId INT = (SELECT UserId FROM Users WHERE Email=N'admin@gmail.com');
DECLARE @UserId INT = (SELECT UserId FROM Users WHERE Email=N'user@gmail.com');
DECLARE @ToeicId INT = (SELECT CategoryId FROM Categories WHERE CategoryName=N'TOEIC');
DECLARE @IeltsId INT = (SELECT CategoryId FROM Categories WHERE CategoryName=N'IELTS');
DECLARE @SpeakingId INT = (SELECT CategoryId FROM Categories WHERE CategoryName=N'Giao tiếp');

INSERT INTO FlashcardSets(UserId,CategoryId,Title,Description,IsPublic,StudyCount,ViewCount) VALUES
(@AdminId,@ToeicId,N'Từ vựng tiếng Anh văn phòng',N'Những từ thiết yếu trong môi trường công sở hiện đại.',1,284,1350),
(@UserId,@SpeakingId,N'Từ vựng tiếng Anh giao tiếp cơ bản',N'Bắt đầu các cuộc trò chuyện tự nhiên và tự tin hơn.',1,196,980),
(@AdminId,@IeltsId,N'900 từ IELTS',N'Từ vựng quan trọng cho bốn kỹ năng IELTS.',1,412,2240),
(@UserId,@IeltsId,N'Academic Word List',N'Nhóm từ học thuật thường gặp trong bài đọc và bài viết.',1,328,1760);

DECLARE @Office INT=(SELECT SetId FROM FlashcardSets WHERE Title=N'Từ vựng tiếng Anh văn phòng');
DECLARE @Basic INT=(SELECT SetId FROM FlashcardSets WHERE Title=N'Từ vựng tiếng Anh giao tiếp cơ bản');
DECLARE @Ielts INT=(SELECT SetId FROM FlashcardSets WHERE Title=N'900 từ IELTS');
DECLARE @Academic INT=(SELECT SetId FROM FlashcardSets WHERE Title=N'Academic Word List');
DECLARE @Img NVARCHAR(500)=N'https://images.unsplash.com/photo-1456513080510-7bf3a84b82f8?auto=format&fit=crop&w=800&q=80';

INSERT INTO Flashcards(SetId,Term,Definition,Example,Pronunciation,PartOfSpeech,ImageUrl) VALUES
(@Office,N'absent',N'vắng mặt',N'She was absent from the meeting yesterday.',N'/ˈæbsənt/',N'adjective',N'https://images.unsplash.com/photo-1497366754035-f200968a6e72?auto=format&fit=crop&w=800&q=80'),
(@Office,N'accept',N'chấp nhận',N'Please accept our formal invitation.',N'/əkˈsept/',N'verb',@Img),
(@Office,N'office',N'văn phòng',N'Our new office is on the fifth floor.',N'/ˈɒfɪs/',N'noun',N'https://images.unsplash.com/photo-1497366811353-6870744d04b2?auto=format&fit=crop&w=800&q=80'),
(@Office,N'contract',N'hợp đồng',N'Both parties signed the contract.',N'/ˈkɒntrækt/',N'noun',N'https://images.unsplash.com/photo-1450101499163-c8848c66ca85?auto=format&fit=crop&w=800&q=80'),
(@Office,N'customer',N'khách hàng',N'The customer asked for more information.',N'/ˈkʌstəmər/',N'noun',@Img),
(@Office,N'meeting',N'cuộc họp',N'The weekly meeting starts at nine.',N'/ˈmiːtɪŋ/',N'noun',N'https://images.unsplash.com/photo-1521737604893-d14cc237f11d?auto=format&fit=crop&w=800&q=80'),
(@Office,N'schedule',N'lịch trình',N'My schedule is full this afternoon.',N'/ˈʃedjuːl/',N'noun',N'https://images.unsplash.com/photo-1506784983877-45594efa4cbe?auto=format&fit=crop&w=800&q=80'),
(@Office,N'prepare',N'chuẩn bị',N'We need to prepare the sales report.',N'/prɪˈpeər/',N'verb',@Img),
(@Office,N'important',N'quan trọng',N'This is an important client.',N'/ɪmˈpɔːtənt/',N'adjective',@Img),
(@Office,N'deadline',N'hạn chót',N'The project deadline is next Friday.',N'/ˈdedlaɪn/',N'noun',N'https://images.unsplash.com/photo-1484480974693-6ca0a78fb36b?auto=format&fit=crop&w=800&q=80'),

(@Basic,N'hello',N'xin chào',N'Hello, it is nice to meet you.',N'/həˈləʊ/',N'interjection',@Img),
(@Basic,N'goodbye',N'tạm biệt',N'We said goodbye at the station.',N'/ˌɡʊdˈbaɪ/',N'interjection',@Img),
(@Basic,N'please',N'làm ơn',N'Please sit down and make yourself comfortable.',N'/pliːz/',N'adverb',@Img),
(@Basic,N'thank you',N'cảm ơn bạn',N'Thank you for your kindness.',N'/ˈθæŋk juː/',N'phrase',@Img),
(@Basic,N'sorry',N'xin lỗi',N'I am sorry for being late.',N'/ˈsɒri/',N'adjective',@Img),
(@Basic,N'help',N'giúp đỡ',N'Could you help me with this bag?',N'/help/',N'verb',@Img),
(@Basic,N'understand',N'hiểu',N'I understand what you mean.',N'/ˌʌndəˈstænd/',N'verb',@Img),
(@Basic,N'repeat',N'lặp lại',N'Could you repeat that, please?',N'/rɪˈpiːt/',N'verb',@Img),
(@Basic,N'address',N'địa chỉ',N'What is your home address?',N'/əˈdres/',N'noun',@Img),
(@Basic,N'friend',N'bạn bè',N'She is my best friend.',N'/frend/',N'noun',@Img),

(@Ielts,N'improve',N'cải thiện',N'Regular practice will improve your fluency.',N'/ɪmˈpruːv/',N'verb',@Img),
(@Ielts,N'achieve',N'đạt được',N'She worked hard to achieve her goal.',N'/əˈtʃiːv/',N'verb',@Img),
(@Ielts,N'environment',N'môi trường',N'We must protect the natural environment.',N'/ɪnˈvaɪrənmənt/',N'noun',@Img),
(@Ielts,N'significant',N'đáng kể, quan trọng',N'There was a significant rise in demand.',N'/sɪɡˈnɪfɪkənt/',N'adjective',@Img),
(@Ielts,N'consequence',N'hậu quả',N'Pollution has serious consequences.',N'/ˈkɒnsɪkwəns/',N'noun',@Img),
(@Ielts,N'decline',N'suy giảm',N'The chart shows a decline in sales.',N'/dɪˈklaɪn/',N'noun',@Img),
(@Ielts,N'essential',N'thiết yếu',N'Water is essential for all life.',N'/ɪˈsenʃəl/',N'adjective',@Img),
(@Ielts,N'perspective',N'góc nhìn',N'The issue needs a global perspective.',N'/pəˈspektɪv/',N'noun',@Img),
(@Ielts,N'sustainable',N'bền vững',N'Cities need sustainable transport.',N'/səˈsteɪnəbəl/',N'adjective',@Img),
(@Ielts,N'demonstrate',N'chứng minh, thể hiện',N'The results demonstrate clear progress.',N'/ˈdemənstreɪt/',N'verb',@Img),

(@Academic,N'analyse',N'phân tích',N'The study analyses consumer behaviour.',N'/ˈænəlaɪz/',N'verb',@Img),
(@Academic,N'approach',N'phương pháp, cách tiếp cận',N'This approach has several advantages.',N'/əˈprəʊtʃ/',N'noun',@Img),
(@Academic,N'assess',N'đánh giá',N'Researchers assessed the impact of the policy.',N'/əˈses/',N'verb',@Img),
(@Academic,N'concept',N'khái niệm',N'The concept is difficult to define.',N'/ˈkɒnsept/',N'noun',@Img),
(@Academic,N'consistent',N'nhất quán',N'The findings are consistent with earlier studies.',N'/kənˈsɪstənt/',N'adjective',@Img),
(@Academic,N'context',N'bối cảnh',N'Words should be learned in context.',N'/ˈkɒntekst/',N'noun',@Img),
(@Academic,N'establish',N'thiết lập, xác lập',N'The evidence establishes a clear link.',N'/ɪˈstæblɪʃ/',N'verb',@Img),
(@Academic,N'factor',N'yếu tố',N'Cost is an important factor.',N'/ˈfæktər/',N'noun',@Img),
(@Academic,N'indicate',N'chỉ ra',N'The data indicate a gradual increase.',N'/ˈɪndɪkeɪt/',N'verb',@Img),
(@Academic,N'method',N'phương pháp',N'The team developed a new research method.',N'/ˈmeθəd/',N'noun',@Img);
GO

UPDATE flashcard
SET ExampleMeaning = meanings.ExampleMeaning
FROM dbo.Flashcards AS flashcard
JOIN (VALUES
    (N'She was absent from the meeting yesterday.', N'Cô ấy đã vắng mặt trong cuộc họp hôm qua.'),
    (N'Please accept our formal invitation.', N'Vui lòng chấp nhận lời mời chính thức của chúng tôi.'),
    (N'Our new office is on the fifth floor.', N'Văn phòng mới của chúng tôi nằm ở tầng năm.'),
    (N'Both parties signed the contract.', N'Cả hai bên đã ký hợp đồng.'),
    (N'The customer asked for more information.', N'Khách hàng đã yêu cầu thêm thông tin.'),
    (N'The weekly meeting starts at nine.', N'Cuộc họp hằng tuần bắt đầu lúc chín giờ.'),
    (N'My schedule is full this afternoon.', N'Lịch trình của tôi kín vào chiều nay.'),
    (N'We need to prepare the sales report.', N'Chúng ta cần chuẩn bị báo cáo bán hàng.'),
    (N'This is an important client.', N'Đây là một khách hàng quan trọng.'),
    (N'The project deadline is next Friday.', N'Hạn chót của dự án là thứ Sáu tuần sau.'),
    (N'Hello, it is nice to meet you.', N'Xin chào, rất vui được gặp bạn.'),
    (N'We said goodbye at the station.', N'Chúng tôi đã nói lời tạm biệt tại nhà ga.'),
    (N'Please sit down and make yourself comfortable.', N'Xin hãy ngồi xuống và cứ tự nhiên.'),
    (N'Thank you for your kindness.', N'Cảm ơn bạn vì lòng tốt của bạn.'),
    (N'I am sorry for being late.', N'Tôi xin lỗi vì đã đến muộn.'),
    (N'Could you help me with this bag?', N'Bạn có thể giúp tôi với chiếc túi này không?'),
    (N'I understand what you mean.', N'Tôi hiểu ý bạn.'),
    (N'Could you repeat that, please?', N'Bạn có thể vui lòng nhắc lại điều đó không?'),
    (N'What is your home address?', N'Địa chỉ nhà của bạn là gì?'),
    (N'She is my best friend.', N'Cô ấy là người bạn thân nhất của tôi.'),
    (N'Regular practice will improve your fluency.', N'Việc luyện tập thường xuyên sẽ cải thiện sự lưu loát của bạn.'),
    (N'She worked hard to achieve her goal.', N'Cô ấy đã làm việc chăm chỉ để đạt được mục tiêu của mình.'),
    (N'We must protect the natural environment.', N'Chúng ta phải bảo vệ môi trường tự nhiên.'),
    (N'There was a significant rise in demand.', N'Đã có sự gia tăng đáng kể về nhu cầu.'),
    (N'Pollution has serious consequences.', N'Ô nhiễm gây ra những hậu quả nghiêm trọng.'),
    (N'The chart shows a decline in sales.', N'Biểu đồ cho thấy doanh số bán hàng sụt giảm.'),
    (N'Water is essential for all life.', N'Nước thiết yếu đối với mọi sự sống.'),
    (N'The issue needs a global perspective.', N'Vấn đề này cần được nhìn nhận từ góc độ toàn cầu.'),
    (N'Cities need sustainable transport.', N'Các thành phố cần phương tiện giao thông bền vững.'),
    (N'The results demonstrate clear progress.', N'Kết quả thể hiện sự tiến bộ rõ ràng.'),
    (N'The study analyses consumer behaviour.', N'Nghiên cứu phân tích hành vi của người tiêu dùng.'),
    (N'This approach has several advantages.', N'Cách tiếp cận này có một số ưu điểm.'),
    (N'Researchers assessed the impact of the policy.', N'Các nhà nghiên cứu đã đánh giá tác động của chính sách.'),
    (N'The concept is difficult to define.', N'Khái niệm này rất khó định nghĩa.'),
    (N'The findings are consistent with earlier studies.', N'Các phát hiện này nhất quán với những nghiên cứu trước đó.'),
    (N'Words should be learned in context.', N'Từ ngữ nên được học trong ngữ cảnh.'),
    (N'The evidence establishes a clear link.', N'Bằng chứng xác lập một mối liên hệ rõ ràng.'),
    (N'Cost is an important factor.', N'Chi phí là một yếu tố quan trọng.'),
    (N'The data indicate a gradual increase.', N'Dữ liệu cho thấy sự gia tăng dần dần.'),
    (N'The team developed a new research method.', N'Nhóm đã phát triển một phương pháp nghiên cứu mới.')
) AS meanings(Example, ExampleMeaning)
    ON meanings.Example = flashcard.Example;
GO
