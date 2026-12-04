// Mumbai's communities as a naming and culture kit: language, faith mix, surnames, given names by sex.
// Weights are rough shares of the city's home languages (2011 census order: Marathi, Hindi, Urdu, Gujarati, then the
// smaller ones) and are a culture knob, not a claim about any one street. Names are common, everyday names only.
// Occupation, money and temperament never depend on the community: only names, faith and festivals do.

export const COMMUNITIES = {
  marathi: {
    w: 0.34, lang: 'Marathi', faith: { hindu: 0.86, buddhist: 0.12, jain: 0.02 },
    family: ['Patil', 'Jadhav', 'Pawar', 'Shinde', 'Kulkarni', 'Deshmukh', 'Gaikwad', 'More', 'Salunkhe', 'Kamble', 'Bhosale', 'Joshi', 'Sawant', 'Chavan', 'Naik', 'Kadam', 'Mane', 'Gokhale'],
    m: ['Aditya', 'Rohan', 'Sachin', 'Rahul', 'Prasad', 'Mahesh', 'Ganesh', 'Vinayak', 'Omkar', 'Tushar', 'Ajinkya', 'Siddharth', 'Nikhil', 'Sameer', 'Amol', 'Kedar', 'Sanket', 'Vishal', 'Pranav', 'Yash', 'Shrikant', 'Datta', 'Vasant', 'Sudhir'],
    f: ['Sneha', 'Pooja', 'Sayali', 'Snehal', 'Ashwini', 'Madhuri', 'Shweta', 'Prajakta', 'Rutuja', 'Aarti', 'Vaishali', 'Manasi', 'Gauri', 'Komal', 'Sonali', 'Ketaki', 'Mrunal', 'Shraddha', 'Anuja', 'Pallavi', 'Sunanda', 'Lata', 'Shobha', 'Usha'],
  },
  hindi: {
    w: 0.20, lang: 'Hindi', faith: { hindu: 1 },
    family: ['Yadav', 'Mishra', 'Pandey', 'Tiwari', 'Gupta', 'Singh', 'Verma', 'Dubey', 'Shukla', 'Chaurasia', 'Prajapati', 'Maurya', 'Upadhyay', 'Jaiswal'],
    m: ['Rakesh', 'Suresh', 'Manoj', 'Ajay', 'Vikas', 'Pankaj', 'Santosh', 'Ravi', 'Deepak', 'Anil', 'Arvind', 'Saurabh', 'Ankit', 'Rajesh', 'Vivek', 'Abhishek', 'Shivam', 'Aman', 'Ramesh', 'Dinesh'],
    f: ['Sunita', 'Rekha', 'Anita', 'Kiran', 'Neha', 'Priya', 'Sapna', 'Rani', 'Kavita', 'Poonam', 'Shalini', 'Nisha', 'Ritu', 'Anjali', 'Pinki', 'Khushboo', 'Sakshi', 'Divya', 'Kamla', 'Savitri'],
  },
  muslim: {
    w: 0.17, lang: 'Urdu', faith: { muslim: 1 },
    family: ['Shaikh', 'Khan', 'Ansari', 'Qureshi', 'Siddiqui', 'Sayyed', 'Pathan', 'Mulla', 'Momin', 'Kazi', 'Chaudhary', 'Mirza'],
    m: ['Imran', 'Salman', 'Arif', 'Faisal', 'Irfan', 'Javed', 'Zubair', 'Sohail', 'Asif', 'Aamir', 'Danish', 'Rehan', 'Sameer', 'Junaid', 'Fahad', 'Altaf', 'Shahid', 'Ayaan', 'Yusuf', 'Rafiq'],
    f: ['Ayesha', 'Fatima', 'Zainab', 'Sana', 'Nazia', 'Shabana', 'Rukhsar', 'Heena', 'Farah', 'Mehreen', 'Saba', 'Nasreen', 'Shaista', 'Uzma', 'Afreen', 'Zoya', 'Alina', 'Tabassum', 'Zubeida', 'Rehana'],
  },
  gujarati: {
    w: 0.11, lang: 'Gujarati', faith: { hindu: 0.7, jain: 0.3 },
    family: ['Shah', 'Mehta', 'Desai', 'Patel', 'Parikh', 'Doshi', 'Gandhi', 'Trivedi', 'Vora', 'Sheth', 'Bhatt', 'Kothari', 'Thakkar', 'Dalal'],
    m: ['Hitesh', 'Jignesh', 'Ketan', 'Paresh', 'Nilesh', 'Bhavesh', 'Dhaval', 'Harsh', 'Parth', 'Chirag', 'Kunal', 'Mehul', 'Viral', 'Jay', 'Darshan', 'Kalpesh', 'Pratik', 'Rushabh', 'Kantilal', 'Mukesh'],
    f: ['Hetal', 'Krupa', 'Bhavna', 'Nidhi', 'Dhara', 'Jinal', 'Kinjal', 'Foram', 'Riddhi', 'Payal', 'Mansi', 'Trupti', 'Hiral', 'Urvi', 'Khushi', 'Janvi', 'Zalak', 'Pooja', 'Hansa', 'Jyoti'],
  },
  south: {
    w: 0.07, lang: 'Tamil', faith: { hindu: 0.9, christian: 0.1 },
    family: ['Iyer', 'Pillai', 'Nair', 'Menon', 'Reddy', 'Rao', 'Shetty', 'Krishnan', 'Subramanian', 'Raman', 'Naidu', 'Kamath'],
    m: ['Karthik', 'Suresh', 'Ganesh', 'Arjun', 'Vijay', 'Prakash', 'Srinivas', 'Venkat', 'Hari', 'Ramesh', 'Balaji', 'Aravind', 'Naveen', 'Sanjay', 'Mohan', 'Kiran', 'Anand', 'Rajiv'],
    f: ['Lakshmi', 'Priya', 'Divya', 'Meena', 'Revathi', 'Kavya', 'Anusha', 'Shruti', 'Deepa', 'Gayathri', 'Sangeetha', 'Radha', 'Vidya', 'Aishwarya', 'Keerthi', 'Nandini', 'Sowmya', 'Janani'],
  },
  catholic: {
    w: 0.05, lang: 'Konkani', faith: { christian: 1 },
    family: ["D'Souza", 'Fernandes', 'Pereira', 'Rodrigues', "D'Mello", 'Gonsalves', 'Pinto', 'Lobo', 'Dias', 'Almeida', 'Coutinho', 'Mascarenhas'],
    m: ['Joseph', 'Anthony', 'Francis', 'Peter', 'Allan', 'Glen', 'Clive', 'Neil', 'Brian', 'Kevin', 'Lloyd', 'Jerome', 'Ryan', 'Dominic', 'Elton', 'Joel', 'Savio', 'Mark'],
    f: ['Maria', 'Agnes', 'Sharon', 'Gloria', 'Rita', 'Lavina', 'Fiona', 'Natasha', 'Carol', 'Melissa', 'Jennifer', 'Sheryl', 'Anita', 'Celine', 'Leona', 'Rhea', 'Tanya', 'Bianca'],
  },
  punjabi: {
    w: 0.03, lang: 'Punjabi', faith: { sikh: 0.55, hindu: 0.45 },
    family: ['Gill', 'Sandhu', 'Malhotra', 'Kapoor', 'Arora', 'Khanna', 'Sethi', 'Bedi', 'Ahuja', 'Chopra', 'Grewal', 'Bajwa'],
    m: ['Harpreet', 'Gurpreet', 'Manpreet', 'Jaspal', 'Rajinder', 'Kuldeep', 'Navdeep', 'Arjun', 'Karan', 'Rohit', 'Varun', 'Tejinder', 'Balwinder', 'Inder', 'Sahil', 'Ishaan'],
    f: ['Harleen', 'Jaspreet', 'Manjeet', 'Simran', 'Navneet', 'Gurleen', 'Rupinder', 'Parminder', 'Ritika', 'Mehak', 'Tanvi', 'Isha', 'Sukhmani', 'Jasleen', 'Prabhjot', 'Noor'],
  },
  bengali: {
    w: 0.02, lang: 'Bengali', faith: { hindu: 1 },
    family: ['Banerjee', 'Chatterjee', 'Mukherjee', 'Das', 'Ghosh', 'Bose', 'Sen', 'Roy', 'Dutta', 'Bhattacharya', 'Sarkar', 'Mitra'],
    m: ['Arnab', 'Sourav', 'Debashish', 'Abhijit', 'Subhajit', 'Anirban', 'Partha', 'Rajat', 'Sayan', 'Tanmoy', 'Indranil', 'Ritwik'],
    f: ['Moumita', 'Sharmila', 'Ananya', 'Rituparna', 'Shreya', 'Paromita', 'Debjani', 'Sohini', 'Tanushree', 'Madhumita', 'Ishita', 'Rimjhim'],
  },
  parsi: {
    w: 0.01, lang: 'Gujarati', faith: { zoroastrian: 1 },
    family: ['Irani', 'Mistry', 'Wadia', 'Engineer', 'Contractor', 'Daruwalla', 'Bharucha', 'Batliwala'],
    m: ['Cyrus', 'Rustom', 'Darius', 'Jehangir', 'Farhad', 'Zubin', 'Kaizad', 'Xerxes'],
    f: ['Shirin', 'Roshan', 'Perizad', 'Delnaz', 'Zenobia', 'Freny', 'Kashmira', 'Dilnavaz'],
  },
};
export const COMMUNITY_W = Object.fromEntries(Object.entries(COMMUNITIES).map(([k, c]) => [k, c.w]));

// festivals each faith keeps (the hooks schedules and moods use later); everyone shares the city's big public ones
export const FESTIVALS = {
  hindu: ['Ganeshotsav', 'Diwali', 'Holi', 'Navratri', 'Gudi Padwa'],
  buddhist: ['Buddha Purnima', 'Dhamma Chakra Day'],
  jain: ['Paryushan', 'Mahavir Jayanti', 'Diwali'],
  muslim: ['Eid al-Fitr', 'Eid al-Adha', 'Ramzan', 'Muharram'],
  christian: ['Christmas', 'Easter', 'Mount Mary Feast'],
  sikh: ['Gurpurab', 'Baisakhi', 'Lohri'],
  zoroastrian: ['Navroz', 'Khordad Sal'],
  city: ['Ganeshotsav', 'Diwali', 'Holi', 'New Year', 'Independence Day'],
};
