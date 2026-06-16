USE VocabularyFlashcardDB;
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
    (N'The team developed a new research method.', N'Nhóm đã phát triển một phương pháp nghiên cứu mới.'),
    (N'I want to improve my English.', N'Tôi muốn cải thiện tiếng Anh của mình.'),
    (N'Most students were absent from school.', N'Hầu hết học sinh đã vắng mặt ở trường.'),
    (N'We accept payment by cash.', N'Chúng tôi chấp nhận thanh toán bằng tiền mặt.'),
    (N'She works in a modern office.', N'Cô ấy làm việc trong một văn phòng hiện đại.'),
    (N'They signed a new contract.', N'Họ đã ký một hợp đồng mới.'),
    (N'We have a meeting at 9 AM.', N'Chúng tôi có một cuộc họp lúc 9 giờ sáng.'),
    (N'The company will improve customer service.', N'Công ty sẽ cải thiện dịch vụ khách hàng.')
) AS meanings(Example, ExampleMeaning)
    ON meanings.Example = flashcard.Example;
GO
