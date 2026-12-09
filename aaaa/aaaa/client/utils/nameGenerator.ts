/**
 * Deterministic Indian name generator from mobile number.
 * ~50,000+ combinations across Hindu, Muslim, Sikh, Christian religions.
 * Name is generated silently — never shown to user.
 */

const HINDU_FIRST = [
  'Aarav','Aditya','Akash','Amit','Anand','Anil','Anish','Arjun','Aryan','Ashok',
  'Ayaan','Bharat','Chetan','Deepak','Dev','Dhruv','Dinesh','Ganesh','Gaurav','Girish',
  'Gopal','Harish','Hemant','Hitesh','Ishan','Jagdish','Jai','Jatin','Karan','Kartik',
  'Kiran','Kishan','Krishna','Kunal','Lalit','Lokesh','Manoj','Mayank','Milan','Mohan',
  'Mukesh','Naresh','Neeraj','Nilesh','Nitin','Om','Pankaj','Param','Paresh','Piyush',
  'Prakash','Prashant','Praveen','Prem','Rajesh','Rajan','Rakesh','Ram','Ramesh','Ravi',
  'Ritesh','Rohan','Rohit','Sachin','Sagar','Sahil','Sanjay','Sanket','Santosh','Saurabh',
  'Shiv','Shivam','Shyam','Siddharth','Soham','Sudhir','Sunil','Suresh','Swapnil','Tarun',
  'Umesh','Vaibhav','Vijay','Vikas','Vinay','Vinod','Vishal','Vivek','Yash','Yogesh',
  'Aaradhya','Aasha','Aishwarya','Anjali','Anushka','Asha','Deepa','Disha','Divya','Durga',
  'Ekta','Gauri','Geeta','Gita','Heena','Hema','Isha','Jyoti','Kajal','Kalpana',
  'Kamla','Kavita','Komal','Kusum','Lata','Lavanya','Madhuri','Mamta','Manisha','Meena',
  'Meera','Megha','Minal','Mira','Nandita','Neelam','Neha','Nidhi','Nisha','Poonam',
  'Pooja','Prachi','Pragati','Priya','Priyanshi','Pushpa','Radha','Ragini','Rashmi','Rekha',
  'Ritu','Riya','Sarita','Seema','Shilpa','Shreya','Sita','Smita','Sneha','Sonal',
  'Sunita','Swati','Tanvi','Tara','Usha','Vandana','Varsha','Veena','Vidya','Vineeta',
];

const HINDU_LAST = [
  'Sharma','Verma','Gupta','Joshi','Singh','Yadav','Mishra','Tiwari','Pandey','Dubey',
  'Shukla','Agarwal','Bansal','Garg','Rastogi','Saxena','Srivastava','Trivedi','Pathak','Chaturvedi',
  'Chauhan','Rajput','Thakur','Patel','Shah','Mehta','Desai','Chaudhari','Bose','Das',
  'Roy','Sen','Ghosh','Mukherjee','Chatterjee','Banerjee','Chakraborty','Nair','Menon','Pillai',
  'Reddy','Rao','Naidu','Kumar','Iyer','Iyengar','Bhat','Hegde','Kamath','Shetty',
  'Kulkarni','Joshi','Deshpande','Patil','Pawar','Gaikwad','Jadhav','Shinde','Mane','More',
];

const MUSLIM_FIRST = [
  'Aabid','Aamir','Aasim','Abdul','Adnan','Aftab','Ahmad','Ahmed','Ajmal','Akbar',
  'Akram','Ali','Altaf','Amin','Amir','Anwar','Arif','Asad','Asif','Atif',
  'Azhar','Aziz','Danish','Farhan','Farooq','Faisal','Faiz','Farooque','Gaus','Hamid',
  'Hasan','Hussain','Ibrahim','Ikram','Imran','Irfan','Iqbal','Ismail','Javed','Junaid',
  'Kabir','Kamal','Kamran','Khalid','Khan','Liaqat','Mahmood','Majid','Mansoor','Maqsood',
  'Meraj','Mohammad','Mohammed','Moiz','Mudassar','Mufti','Mujtaba','Mukhtar','Mumtaz','Munir',
  'Murad','Mustafa','Muzaffar','Nadeem','Naeem','Nasir','Naveed','Nazim','Nazir','Nisar',
  'Noman','Obaid','Omar','Owais','Parvez','Pervez','Qasim','Raheel','Rahim','Rajab',
  'Ramzan','Rashid','Raza','Rehan','Rizwan','Saad','Sabir','Sadiq','Saleem','Salim',
  'Sameer','Sarfaraz','Shahid','Shaikh','Shaukat','Shoaib','Sohail','Sultan','Tahir','Tanveer',
  'Tariq','Umar','Umair','Usman','Waqar','Waseem','Yaseen','Yusuf','Zafar','Zahid','Zain',
  'Aafreen','Aalia','Aasma','Afsana','Afsha','Aisha','Aliya','Amina','Amira','Anisa',
  'Anjum','Arfa','Asma','Ayesha','Azra','Bushra','Dilnoza','Farhana','Fatima','Fazeela',
  'Gulshan','Hana','Hiba','Hina','Humera','Inaya','Iqra','Jasmin','Khadija','Lubna',
  'Madiha','Maryam','Mehwish','Munira','Nadia','Nagma','Naima','Nazneen','Nida','Nisa',
  'Parvin','Rabiya','Rafia','Rahila','Razia','Rehana','Rukhsar','Saba','Safia','Saira',
  'Samina','Sana','Sara','Shaista','Shazia','Shirin','Sobia','Sumaira','Tahira','Tasleem',
  'Uzma','Yasmeen','Yasmin','Zainab','Zara','Zeenat','Zubaida','Zubeda',
];

const MUSLIM_LAST = [
  'Khan','Sheikh','Ansari','Siddiqui','Qureshi','Malik','Chaudhary','Mirza','Rizvi','Hashmi',
  'Abbasi','Bukhari','Naqvi','Zaidi','Husseini','Farooqi','Ayyubi','Osmani','Lodhi','Durrani',
  'Baig','Beg','Mughal','Khilji','Suri','Lodi','Ghori','Ghaznavi','Turk','Baloch',
  'Pathan','Sindhi','Punjabi','Bengali','Kashmiri','Hyderabadi','Lucknowi','Bareillvi','Deoband','Saharanpuri',
];

const SIKH_FIRST = [
  'Amardeep','Amrik','Amritpal','Angad','Baldev','Balvinder','Baljit','Baljinder','Bikram','Charanjit',
  'Daljit','Dalvinder','Davinder','Deepinder','Dilpreet','Gagandeep','Gurdeep','Gurinder','Gurjit','Gurmeet',
  'Gurpreet','Gursharan','Gurwinder','Hardeep','Harinder','Harjit','Harjinder','Harmeet','Harpreet','Harvinder',
  'Inder','Inderjit','Jagdeep','Jagmeet','Jasdeep','Jasjit','Jasvir','Jatinder','Jugdeep','Kuldeep',
  'Kulwinder','Lakhvinder','Lovepreet','Mandeep','Manjit','Manpreet','Navdeep','Navjot','Navpreet','Parmjit',
  'Prabhjot','Ramandeep','Ranjit','Sarabjit','Satinder','Simranjit','Sukhdeep','Sukhjit','Sukhwinder','Tejinder',
];

const SIKH_LAST = [
  'Singh','Kaur','Dhaliwal','Gill','Grewal','Sidhu','Sandhu','Brar','Toor','Atwal',
  'Bajwa','Bassi','Bhatti','Bhatia','Chana','Chatha','Cheema','Deol','Dhillon','Goraya',
  'Hans','Hundal','Kang','Khera','Mangat','Mann','Multani','Nagra','Pannu','Rai','Randhawa',
];

const CHRISTIAN_FIRST = [
  'Abraham','Albert','Alex','Alfred','Andrew','Anthony','Benjamin','Bernard','Charles','Christopher',
  'Clarence','Clive','Daniel','David','Dennis','Donald','Douglas','Edmund','Edward','Edwin',
  'Emmanuel','Eric','Ernest','Eugene','Francis','Frederick','George','Gerald','Gilbert','Gregory',
  'Harold','Harry','Henry','Herbert','James','Jason','Jeremy','John','Jonathan','Joseph',
  'Joshua','Kenneth','Lawrence','Leonard','Leslie','Lewis','Louis','Mark','Martin','Matthew',
  'Michael','Nicholas','Norman','Patrick','Paul','Peter','Philip','Raymond','Richard','Robert',
  'Ronald','Samuel','Sebastian','Simon','Stephen','Steven','Thomas','Timothy','Victor','Vincent',
  'William','Agnes','Alice','Amelia','Anna','Anne','Barbara','Beatrice','Catherine','Charlotte',
  'Christina','Clara','Daisy','Diana','Dorothy','Eleanor','Elizabeth','Emily','Emma','Eva',
  'Florence','Frances','Gloria','Grace','Helen','Irene','Isabel','Jacqueline','Jane','Janet',
  'Jennifer','Jessica','Joan','Joyce','Julie','Karen','Laura','Linda','Lisa','Louise',
  'Lucy','Margaret','Maria','Martha','Mary','Monica','Nancy','Patricia','Rachel','Rebecca',
  'Rose','Ruth','Sandra','Sarah','Sharon','Sheila','Sophia','Susan','Teresa','Victoria',
];

const CHRISTIAN_LAST = [
  'Fernandes','D\'Souza','Pereira','Rodrigues','Gomes','Pinto','Mendes','Dias','Nunes','Carvalho',
  'Almeida','Barbosa','Cardoso','Costa','Cruz','Cunha','Ferreira','Figueiredo','Lopes','Martins',
  'Miranda','Moreira','Oliveira','Santos','Silva','Sousa','Xavier','Thomas','George','Joseph',
  'Mathew','Philip','Simon','Abraham','Isaac','Jacob','Moses','Samuel','David','John',
];

// All pools merged with religion tag for deterministic selection
const POOLS = [
  { first: HINDU_FIRST, last: HINDU_LAST, weight: 40 },
  { first: MUSLIM_FIRST, last: MUSLIM_LAST, weight: 30 },
  { first: SIKH_FIRST, last: SIKH_LAST, weight: 20 },
  { first: CHRISTIAN_FIRST, last: CHRISTIAN_LAST, weight: 10 },
];

// Cumulative weights: [40, 70, 90, 100]
const CUMULATIVE = POOLS.reduce<number[]>((acc, p) => {
  acc.push((acc[acc.length - 1] ?? 0) + p.weight);
  return acc;
}, []);

const pickPool = (seed: number) => {
  const v = seed % CUMULATIVE[CUMULATIVE.length - 1];
  return POOLS[CUMULATIVE.findIndex((c) => v < c)];
};

/**
 * Deterministically generates a full Indian name from a 10-digit mobile number.
 * Same mobile always returns the same name.
 */
export const generateNameFromMobile = (mobile: string): string => {
  const digits = mobile.replace(/\D/g, '').slice(-10);
  if (digits.length < 6) return 'User';

  const seed1 = parseInt(digits.slice(0, 5), 10);
  const seed2 = parseInt(digits.slice(5), 10);

  const pool = pickPool(seed1);
  const firstName = pool.first[seed1 % pool.first.length];
  const lastName = pool.last[seed2 % pool.last.length];

  return `${firstName} ${lastName}`;
};

/**
 * Converts generated name to a valid email format accepted by backend.
 * e.g. "Arjun Sharma" → "arjun.sharma@user.in"
 */
export const generateEmailFromMobile = (mobile: string): string => {
  const name = generateNameFromMobile(mobile);
  const normalized = name
    .toLowerCase()
    .replace(/[^a-z\s]/g, '')
    .trim()
    .replace(/\s+/g, '.');
  return `${normalized}@user.in`;
};
