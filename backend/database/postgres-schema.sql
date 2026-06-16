CREATE TABLE IF NOT EXISTS users (
  userid SERIAL PRIMARY KEY,
  fullname VARCHAR(100) NOT NULL,
  email VARCHAR(100) NOT NULL UNIQUE,
  passwordhash VARCHAR(255) NOT NULL,
  role VARCHAR(20) NOT NULL DEFAULT 'User',
  status VARCHAR(20) NOT NULL DEFAULT 'Active',
  avatarurl TEXT,
  createdat TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS categories (
  categoryid SERIAL PRIMARY KEY,
  categoryname VARCHAR(100) NOT NULL UNIQUE,
  description TEXT
);

CREATE TABLE IF NOT EXISTS flashcardsets (
  setid SERIAL PRIMARY KEY,
  userid INT NOT NULL REFERENCES users(userid) ON DELETE CASCADE,
  categoryid INT REFERENCES categories(categoryid) ON DELETE SET NULL,
  title VARCHAR(200) NOT NULL,
  description TEXT,
  ispublic BOOLEAN NOT NULL DEFAULT TRUE,
  ishidden BOOLEAN NOT NULL DEFAULT FALSE,
  viewcount INT NOT NULL DEFAULT 0,
  studycount INT NOT NULL DEFAULT 0,
  clonefromsetid INT,
  approvalstatus VARCHAR(20) NOT NULL DEFAULT 'Approved',
  rejectionreason TEXT,
  createdat TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS flashcards (
  cardid SERIAL PRIMARY KEY,
  setid INT NOT NULL REFERENCES flashcardsets(setid) ON DELETE CASCADE,
  term VARCHAR(200) NOT NULL,
  definition TEXT NOT NULL,
  example TEXT,
  examplemeaning TEXT,
  pronunciation VARCHAR(100),
  partofspeech VARCHAR(50),
  imageurl TEXT,
  createdat TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS studyprogress (
  progressid SERIAL PRIMARY KEY,
  userid INT NOT NULL REFERENCES users(userid) ON DELETE CASCADE,
  setid INT NOT NULL REFERENCES flashcardsets(setid) ON DELETE CASCADE,
  totalcards INT NOT NULL DEFAULT 0,
  rememberedcards INT NOT NULL DEFAULT 0,
  notrememberedcards INT NOT NULL DEFAULT 0,
  laststudiedat TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(userid,setid)
);

CREATE TABLE IF NOT EXISTS quizresults (
  resultid SERIAL PRIMARY KEY,
  userid INT NOT NULL REFERENCES users(userid) ON DELETE CASCADE,
  setid INT REFERENCES flashcardsets(setid) ON DELETE SET NULL,
  score INT NOT NULL DEFAULT 0,
  totalquestions INT NOT NULL DEFAULT 0,
  correctanswers INT NOT NULL DEFAULT 0,
  wronganswers INT NOT NULL DEFAULT 0,
  takenat TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS favorites (
  favoriteid SERIAL PRIMARY KEY,
  userid INT NOT NULL REFERENCES users(userid) ON DELETE CASCADE,
  setid INT NOT NULL REFERENCES flashcardsets(setid) ON DELETE CASCADE,
  createdat TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(userid,setid)
);

CREATE TABLE IF NOT EXISTS reports (
  reportid SERIAL PRIMARY KEY,
  userid INT NOT NULL REFERENCES users(userid) ON DELETE CASCADE,
  setid INT NOT NULL REFERENCES flashcardsets(setid) ON DELETE CASCADE,
  reason TEXT NOT NULL,
  status VARCHAR(20) NOT NULL DEFAULT 'Pending',
  createdat TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS userpoints (
  userpointid SERIAL PRIMARY KEY,
  userid INT NOT NULL UNIQUE REFERENCES users(userid) ON DELETE CASCADE,
  totalpoints INT NOT NULL DEFAULT 0,
  studypoints INT NOT NULL DEFAULT 0,
  quizpoints INT NOT NULL DEFAULT 0,
  gamepoints INT NOT NULL DEFAULT 0,
  streakbonus INT NOT NULL DEFAULT 0,
  updatedat TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS usercardmemory (
  memoryid SERIAL PRIMARY KEY,
  userid INT NOT NULL REFERENCES users(userid) ON DELETE CASCADE,
  cardid INT NOT NULL REFERENCES flashcards(cardid) ON DELETE CASCADE,
  rememberlevel INT NOT NULL DEFAULT 0,
  correctcount INT NOT NULL DEFAULT 0,
  wrongcount INT NOT NULL DEFAULT 0,
  lastreviewedat TIMESTAMPTZ,
  nextreviewat TIMESTAMPTZ,
  isdifficult BOOLEAN NOT NULL DEFAULT FALSE,
  createdat TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updatedat TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(userid,cardid)
);

CREATE TABLE IF NOT EXISTS studystreaks (
  streakid SERIAL PRIMARY KEY,
  userid INT NOT NULL UNIQUE REFERENCES users(userid) ON DELETE CASCADE,
  currentstreak INT NOT NULL DEFAULT 0,
  longeststreak INT NOT NULL DEFAULT 0,
  laststudydate DATE,
  updatedat TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS learninggoals (
  goalid SERIAL PRIMARY KEY,
  userid INT NOT NULL UNIQUE REFERENCES users(userid) ON DELETE CASCADE,
  dailynewcardstarget INT NOT NULL DEFAULT 10,
  dailyreviewtarget INT NOT NULL DEFAULT 20,
  dailyquiztarget INT NOT NULL DEFAULT 1,
  createdat TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updatedat TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS dailylearningstats (
  statid SERIAL PRIMARY KEY,
  userid INT NOT NULL REFERENCES users(userid) ON DELETE CASCADE,
  studydate DATE NOT NULL,
  newcardsstudied INT NOT NULL DEFAULT 0,
  reviewcardsstudied INT NOT NULL DEFAULT 0,
  quizcompleted INT NOT NULL DEFAULT 0,
  rememberedcards INT NOT NULL DEFAULT 0,
  difficultcards INT NOT NULL DEFAULT 0,
  createdat TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updatedat TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(userid,studydate)
);

CREATE TABLE IF NOT EXISTS gameresults (
  gameresultid SERIAL PRIMARY KEY,
  userid INT NOT NULL REFERENCES users(userid) ON DELETE CASCADE,
  setid INT REFERENCES flashcardsets(setid) ON DELETE SET NULL,
  gametype VARCHAR(50) NOT NULL,
  score INT NOT NULL DEFAULT 0,
  totalquestions INT NOT NULL DEFAULT 0,
  correctanswers INT NOT NULL DEFAULT 0,
  wronganswers INT NOT NULL DEFAULT 0,
  timespentseconds INT NOT NULL DEFAULT 0,
  playedat TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS importlogs (
  importlogid SERIAL PRIMARY KEY,
  userid INT NOT NULL REFERENCES users(userid) ON DELETE CASCADE,
  setid INT NOT NULL REFERENCES flashcardsets(setid) ON DELETE CASCADE,
  filename TEXT,
  totalrows INT NOT NULL DEFAULT 0,
  successrows INT NOT NULL DEFAULT 0,
  failedrows INT NOT NULL DEFAULT 0,
  createdat TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS usercardnotes (
  noteid SERIAL PRIMARY KEY,
  userid INT NOT NULL REFERENCES users(userid) ON DELETE CASCADE,
  cardid INT NOT NULL REFERENCES flashcards(cardid) ON DELETE CASCADE,
  notecontent TEXT NOT NULL,
  createdat TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updatedat TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(userid,cardid)
);

CREATE TABLE IF NOT EXISTS setratings (
  ratingid SERIAL PRIMARY KEY,
  userid INT NOT NULL REFERENCES users(userid) ON DELETE CASCADE,
  setid INT NOT NULL REFERENCES flashcardsets(setid) ON DELETE CASCADE,
  rating INT NOT NULL CHECK(rating BETWEEN 1 AND 5),
  comment TEXT,
  createdat TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updatedat TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(userid,setid)
);

CREATE TABLE IF NOT EXISTS cardreports (
  cardreportid SERIAL PRIMARY KEY,
  userid INT NOT NULL REFERENCES users(userid) ON DELETE CASCADE,
  cardid INT NOT NULL REFERENCES flashcards(cardid) ON DELETE CASCADE,
  setid INT REFERENCES flashcardsets(setid) ON DELETE SET NULL,
  reasontype VARCHAR(50) NOT NULL,
  description TEXT,
  status VARCHAR(20) NOT NULL DEFAULT 'Pending',
  adminnote TEXT,
  createdat TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updatedat TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS notifications (
  notificationid SERIAL PRIMARY KEY,
  userid INT NOT NULL REFERENCES users(userid) ON DELETE CASCADE,
  title VARCHAR(200) NOT NULL,
  message TEXT NOT NULL,
  type VARCHAR(50) NOT NULL DEFAULT 'info',
  isread BOOLEAN NOT NULL DEFAULT FALSE,
  linkurl TEXT,
  createdat TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS practicetests (
  testid SERIAL PRIMARY KEY,
  userid INT NOT NULL REFERENCES users(userid) ON DELETE CASCADE,
  title VARCHAR(200),
  categoryid INT REFERENCES categories(categoryid) ON DELETE SET NULL,
  totalquestions INT NOT NULL DEFAULT 0,
  timelimitminutes INT NOT NULL DEFAULT 10,
  score INT NOT NULL DEFAULT 0,
  correctanswers INT NOT NULL DEFAULT 0,
  wronganswers INT NOT NULL DEFAULT 0,
  timespentseconds INT NOT NULL DEFAULT 0,
  createdat TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  completedat TIMESTAMPTZ
);

CREATE TABLE IF NOT EXISTS practicetestdetails (
  detailid SERIAL PRIMARY KEY,
  testid INT NOT NULL REFERENCES practicetests(testid) ON DELETE CASCADE,
  cardid INT NOT NULL REFERENCES flashcards(cardid) ON DELETE CASCADE,
  questiontext TEXT,
  correctanswer TEXT,
  useranswer TEXT,
  iscorrect BOOLEAN NOT NULL DEFAULT FALSE,
  createdat TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS exportlogs (
  exportlogid SERIAL PRIMARY KEY,
  userid INT NOT NULL REFERENCES users(userid) ON DELETE CASCADE,
  setid INT NOT NULL REFERENCES flashcardsets(setid) ON DELETE CASCADE,
  exporttype VARCHAR(20) NOT NULL,
  createdat TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS activitylogs (
  activitylogid SERIAL PRIMARY KEY,
  userid INT REFERENCES users(userid) ON DELETE SET NULL,
  actiontype VARCHAR(100) NOT NULL,
  entitytype VARCHAR(100),
  entityid INT,
  description TEXT,
  createdat TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS generatedflashcardsessions (
  sessionid SERIAL PRIMARY KEY,
  userid INT NOT NULL REFERENCES users(userid) ON DELETE CASCADE,
  sourcetext TEXT NOT NULL,
  targetsetid INT REFERENCES flashcardsets(setid) ON DELETE SET NULL,
  totalwords INT NOT NULL DEFAULT 0,
  selectedwords INT NOT NULL DEFAULT 0,
  createdcards INT NOT NULL DEFAULT 0,
  createdat TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS generatedflashcardcandidates (
  candidateid SERIAL PRIMARY KEY,
  sessionid INT NOT NULL REFERENCES generatedflashcardsessions(sessionid) ON DELETE CASCADE,
  word VARCHAR(200) NOT NULL,
  suggesteddefinition TEXT,
  examplesentence TEXT,
  examplemeaning TEXT,
  partofspeech VARCHAR(50),
  isselected BOOLEAN NOT NULL DEFAULT FALSE,
  createdat TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS badges (
  badgeid SERIAL PRIMARY KEY,
  badgecode VARCHAR(100) NOT NULL UNIQUE,
  badgename VARCHAR(200) NOT NULL,
  description TEXT,
  icon VARCHAR(50),
  conditiontype VARCHAR(100) NOT NULL,
  conditionvalue INT NOT NULL DEFAULT 0,
  createdat TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS userbadges (
  userbadgeid SERIAL PRIMARY KEY,
  userid INT NOT NULL REFERENCES users(userid) ON DELETE CASCADE,
  badgeid INT NOT NULL REFERENCES badges(badgeid) ON DELETE CASCADE,
  earnedat TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(userid,badgeid)
);

CREATE TABLE IF NOT EXISTS dailymissions (
  missionid SERIAL PRIMARY KEY,
  missioncode VARCHAR(100) NOT NULL UNIQUE,
  missionname VARCHAR(200) NOT NULL,
  description TEXT,
  missiontype VARCHAR(100) NOT NULL,
  targetvalue INT NOT NULL DEFAULT 1,
  rewardpoints INT NOT NULL DEFAULT 0,
  isactive BOOLEAN NOT NULL DEFAULT TRUE,
  createdat TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS usermissionprogress (
  progressid SERIAL PRIMARY KEY,
  userid INT NOT NULL REFERENCES users(userid) ON DELETE CASCADE,
  missionid INT NOT NULL REFERENCES dailymissions(missionid) ON DELETE CASCADE,
  missiondate DATE NOT NULL,
  currentvalue INT NOT NULL DEFAULT 0,
  targetvalue INT NOT NULL DEFAULT 1,
  iscompleted BOOLEAN NOT NULL DEFAULT FALSE,
  completedat TIMESTAMPTZ,
  createdat TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updatedat TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(userid,missionid,missiondate)
);

CREATE TABLE IF NOT EXISTS studygroups (
  groupid SERIAL PRIMARY KEY,
  owneruserid INT NOT NULL REFERENCES users(userid) ON DELETE CASCADE,
  groupname VARCHAR(200) NOT NULL,
  description TEXT,
  groupcode VARCHAR(20) NOT NULL UNIQUE,
  ispublic BOOLEAN NOT NULL DEFAULT FALSE,
  createdat TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS studygroupmembers (
  memberid SERIAL PRIMARY KEY,
  groupid INT NOT NULL REFERENCES studygroups(groupid) ON DELETE CASCADE,
  userid INT NOT NULL REFERENCES users(userid) ON DELETE CASCADE,
  role VARCHAR(20) NOT NULL DEFAULT 'Member',
  status VARCHAR(20) NOT NULL DEFAULT 'Active',
  joinedat TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(groupid,userid)
);

CREATE TABLE IF NOT EXISTS studygroupsets (
  groupsetid SERIAL PRIMARY KEY,
  groupid INT NOT NULL REFERENCES studygroups(groupid) ON DELETE CASCADE,
  setid INT NOT NULL REFERENCES flashcardsets(setid) ON DELETE CASCADE,
  addedbyuserid INT NOT NULL REFERENCES users(userid) ON DELETE CASCADE,
  createdat TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(groupid,setid)
);

CREATE TABLE IF NOT EXISTS groupassignments (
  assignmentid SERIAL PRIMARY KEY,
  groupid INT NOT NULL REFERENCES studygroups(groupid) ON DELETE CASCADE,
  setid INT NOT NULL REFERENCES flashcardsets(setid) ON DELETE CASCADE,
  createdbyuserid INT NOT NULL REFERENCES users(userid) ON DELETE CASCADE,
  title VARCHAR(200) NOT NULL,
  description TEXT,
  duedate TIMESTAMPTZ,
  requiredquizscore INT NOT NULL DEFAULT 0,
  createdat TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS groupassignmentprogress (
  assignmentprogressid SERIAL PRIMARY KEY,
  assignmentid INT NOT NULL REFERENCES groupassignments(assignmentid) ON DELETE CASCADE,
  userid INT NOT NULL REFERENCES users(userid) ON DELETE CASCADE,
  status VARCHAR(20) NOT NULL DEFAULT 'NotStarted',
  bestquizscore INT NOT NULL DEFAULT 0,
  cardsstudied INT NOT NULL DEFAULT 0,
  completedat TIMESTAMPTZ,
  updatedat TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(assignmentid,userid)
);

CREATE TABLE IF NOT EXISTS learningreports (
  reportid SERIAL PRIMARY KEY,
  userid INT NOT NULL REFERENCES users(userid) ON DELETE CASCADE,
  reporttype VARCHAR(20) NOT NULL,
  startdate DATE NOT NULL,
  enddate DATE NOT NULL,
  totalcardsstudied INT NOT NULL DEFAULT 0,
  totalreviews INT NOT NULL DEFAULT 0,
  totalquizzes INT NOT NULL DEFAULT 0,
  totalgames INT NOT NULL DEFAULT 0,
  averagequizscore DOUBLE PRECISION NOT NULL DEFAULT 0,
  difficultcardscount INT NOT NULL DEFAULT 0,
  streakdays INT NOT NULL DEFAULT 0,
  generatedat TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(userid,reporttype,startdate,enddate)
);

CREATE INDEX IF NOT EXISTS idx_flashcards_setid ON flashcards(setid);
CREATE INDEX IF NOT EXISTS idx_flashcardsets_public ON flashcardsets(ispublic,ishidden,approvalstatus);
CREATE INDEX IF NOT EXISTS idx_notifications_user_read ON notifications(userid,isread,createdat DESC);
