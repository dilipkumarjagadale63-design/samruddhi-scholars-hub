# Samruddhi Scholars Hub

Create a complete, bug-free, mobile-first website for Samruddhi Classes, Barshi, Maharashtra. Every button must work.



=== ABOUT ===

Tuition Name: Samruddhi Classes, Barshi

Teachers:

- Prof. M.D. Waykule - M.Sc, B.Ed - Maths

- Prof. P.M. Waykule - M.Sc, B.Ed - Science

Subjects: Maths, Science, English

Class: 10th only

Language: Simple Marathi + English mix.

Design: Clean, Professional, Blue and White, Mobile Friendly.



=== HOME PAGE ===

Top: Samruddhi Classes, Barshi Show names : Prof. M.D. Waykule - M.Sc, B.Ed | Prof. P.M. Waykule - M.Sc, B.Ed

Subjects: Maths, Science, English

Buttons: [Student Login] [Sir / Admin Login]



=== STUDENT LOGIN ===

Login with Student Name + Mobile Number.

After login, student sees ONLY his own dashboard.



STUDENT DASHBOARD:

Top: Show Student Photo in Circle, Student Name, Class 10th, Mobile Number.

Below show 3 Sections:



1. FEE - Total Rs 20000

Progress Bar: Paid / Remaining

5 Tappe with Paid / Pending badge:

- Tappa 1: Pravesh Ghetana - Rs 4000

- Tappa 2: 1 to 10 June - Rs 4000

- Tappa 3: 1 to 10 August - Rs 4000

- Tappa 4: 1 to 10 October - Rs 4000

- Tappa 5: 1 to 10 December - Rs 4000

Show: Bharli Fee, Rahili Fee



2. ATTENDANCE:

Boxes: Present Days, Absent Days, Attendance %

List Last 15 Days: Date + Present Green Tick / Absent Red Cross



3. MARKS:

Table: Subject | Test | Marks / 20

Show Bar Chart of Marks.

Logout Button.



=== ADMIN LOGIN - STRONG PASSWORD ===

Admin Login Page with ID and Password fields.

Admin ID: waykule

Admin Password: Waykule@Barshi2026

This is a strong password, do not change it to a simple password.

If ID or Password is wrong, show error: "Chukicha ID kinva Password"

If correct, go to Admin Dashboard.

Student cannot access Admin Dashboard.



ADMIN DASHBOARD:

Top: Welcome Sir, Total Students, Total Fee Pending, Today Attendance



1. ALL STUDENTS LIST:

Show Card for each student: Student Photo in Circle, Name, Class 10th, Mobile, Fee Pending, Attendance %, [View Details] button.



2. ADD NEW STUDENT - WITH PHOTO:

Form: Student Name, Mobile Number, Class - 10th, Student Photo - [Upload Photo Button - Choose from Gallery / Camera]

Save button adds student with photo to list. Photo must show in list and in student dashboard.



3. EDIT STUDENT PHOTO:

In View Details, Sir can click [Change Photo] to upload new photo for that student.



4. ATTENDANCE MANAGEMENT:

Select Date - Default Today.

Show All Students List with Photo + Name + [Present] [Absent] buttons.

[Save Attendance] button saves. Must update in Student Dashboard.



5. FEE MANAGEMENT:

Select Student, Show his 5 Tappe, Each Tappa has [Mark as Paid] button. Updates Student Dashboard.



6. MARKS MANAGEMENT:

Select Student, Select Subject - Maths / Science / English, Test Name, Marks out of 20, [Save Marks].



Admin Logout Button.



=== DEMO DATA ===

1. Rohan - 10th - 9876543210 - Use a boy student avatar photo - Fee Paid till Tappa 4, Pending Tappa 5 Dec Rs 4000 - Attendance 88% - Marks Maths 18/20, Science 15/20, English 17/20

2. Priya - 10th - 9876543211 - Use a girl student avatar photo - Fee Paid till Tappa 3, Pending 8000 - Attendance 95% - Marks Maths 19/20, Science 18/20, English 19/20

3. Om - 10th - 9876543212 - Use a boy student avatar photo - Fee Paid till Tappa 2, Pending 12000 - Attendance 80% - Marks Maths 14/20, Science 12/20, English 15/20



=== NO BUG RULES ===

- All buttons must work, no dead button.

- Fee total must be 20000 = 5 x 4000, calculation correct.

- Student photo uploaded by Admin must show immediately in both Admin List and Student Dashboard.

- If Admin marks Attendance, Fee, Marks, it must update in Student Dashboard instantly.

- Must work perfectly on mobile.

This project was built with [Lovable](https://lovable.dev).

**Live app**: https://samruddhi-scholars-hub.lovable.app

## Build with Lovable

Continue developing this project in the [Lovable editor](https://lovable.dev/projects/a03cf236-1315-57e1-8f31-4141d6b20127).

- **Ship faster**: describe what you want to build and Lovable handles the code.
- **Stay in sync**: every change made in Lovable is committed straight to this repository.
- **Full ownership**: this code is yours. Push to `main` on GitHub and your changes sync back into Lovable, ready for your next prompt.

## Development

Prefer working locally? You need Node.js and npm — [install with nvm](https://github.com/nvm-sh/nvm#installing-and-updating).

```sh
git clone <this-repository-url>
cd <repository-name>
npm i
npm run dev
```
