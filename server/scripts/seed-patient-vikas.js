import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';
import mongoose from 'mongoose';

import { User } from '../modules/users/user.model.js';
import { Record } from '../modules/records/record.model.js';
import { Prescription } from '../modules/prescriptions/prescription.model.js';
import { TimelineEvent } from '../modules/timeline-events/timeline-event.model.js';
import { Appointment } from '../modules/appointments/appointment.model.js';
import {
  Consultation,
  ConsultationMessage,
} from '../modules/consultations/consultation.model.js';
import { EmergencyContact } from '../modules/emergency/models/emergency-contact.model.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

dotenv.config({ path: path.resolve(__dirname, '../.env') });

const TARGET_EMAIL = 'vikaskbaboria@gmail.com';
const TARGET_PASS = 'jko8k7826';

function daysFromNow(days, hours = 10, minutes = 0) {
  const d = new Date();
  d.setDate(d.getDate() + days);
  d.setHours(hours, minutes, 0, 0);
  return d;
}

async function ensureVerifiedDoctor({
  email,
  name,
  specialization,
  licenseNumber,
  hospitalOrClinic,
  consultationFee,
  bio,
}) {
  let doctor = await User.findOne({ email }).select('+password');
  if (!doctor) {
    doctor = new User({
      role: 'doctor',
      name,
      email,
      password: 'DoctorSeedPass!2026',
      specialization,
      licenseNumber,
      hospitalOrClinic,
      consultationFee,
      bio,
      isVerified: true,
      verificationStatus: 'verified',
      isAvailableForBooking: true,
      workingHours: { start: '09:00', end: '18:00' },
      workingDays: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'],
    });
    await doctor.save();
  } else {
    doctor.role = 'doctor';
    doctor.isVerified = true;
    doctor.verificationStatus = 'verified';
    doctor.isAvailableForBooking = true;
    doctor.specialization = doctor.specialization || specialization;
    doctor.hospitalOrClinic = doctor.hospitalOrClinic || hospitalOrClinic;
    await doctor.save();
  }
  return doctor;
}

async function seedPatientData() {
  const uri = process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/ayuraksha';
  console.log('Connecting to MongoDB...');
  await mongoose.connect(uri);

  // 1. Upsert patient vikaskbaboria@gmail.com with exact password jko8k7826
  let patient = await User.findOne({ email: TARGET_EMAIL }).select('+password');

  const patientProfileFields = {
    role: 'patient',
    name: 'Vikas Baboria',
    email: TARGET_EMAIL,
    age: 27,
    bloodGroup: 'B+',
    phone: '+91-9876543210',
    allergies: ['Penicillin', 'Sulfa Drugs', 'Dust Mites'],
    isActive: true,
    isVerified: true,
    verificationStatus: 'verified',
    emergencyContacts: [
      {
        name: 'Sunita Baboria',
        relationship: 'Mother',
        phone: '+91-9810045678',
      },
      {
        name: 'Rahul Baboria',
        relationship: 'Brother',
        phone: '+91-9810098765',
      },
    ],
    emergencyInfo: {
      criticalConditions: ['Mild Bronchial Asthma', 'Seasonal Allergic Rhinitis'],
      notes: 'Carries Salbutamol rescue inhaler. Severe reaction to Penicillin and Sulfa drugs.',
      organDonor: true,
      primaryPhysician: {
        name: 'Dr. Ananya Sharma',
        phone: '+91-9811122233',
        hospital: 'AyuRaksha Medical Center',
      },
      insuranceInfo: {
        provider: 'Star Health MediClassic',
        policyNumber: 'SH-IND-8849201',
      },
      isEnabled: true,
    },
    location: {
      address: 'Sector 18, Rohini',
      city: 'New Delhi',
      state: 'Delhi',
      country: 'India',
      postalCode: '110089',
      latitude: 28.7383,
      longitude: 77.1165,
      isAllowed: true,
      updatedAt: new Date(),
    },
    alertPreferences: {
      enabled: true,
      minSeverity: 'moderate',
      diseases: ['Fever', 'Dengue', 'Respiratory / Cough'],
      radiusKm: 25,
    },
  };

  if (!patient) {
    patient = new User({
      ...patientProfileFields,
      password: TARGET_PASS,
    });
    await patient.save();
    console.log('Created patient account:', TARGET_EMAIL);
  } else {
    Object.assign(patient, patientProfileFields);
    patient.password = TARGET_PASS;
    await patient.save();
    console.log('Updated existing patient account & password:', TARGET_EMAIL);
  }

  // Verify password hashes & compares cleanly
  const verifyUser = await User.findById(patient._id).select('+password');
  const passwordValid = await verifyUser.comparePassword(TARGET_PASS);
  if (!passwordValid) {
    throw new Error('Password verification check failed after saving patient!');
  }

  // 2. Ensure verified doctors exist for appointments & consultations
  const drAnanya = await ensureVerifiedDoctor({
    email: 'dr.ananya.sharma@ayuraksha.io',
    name: 'Dr. Ananya Sharma',
    specialization: 'Pulmonology & Respiratory Medicine',
    licenseNumber: 'DMC-2019-44821',
    hospitalOrClinic: 'AyuRaksha Medical Center, New Delhi',
    consultationFee: 600,
    bio: 'Consultant Pulmonologist specializing in asthma, bronchitis, and chest radiograph triage.',
  });

  const drRohan = await ensureVerifiedDoctor({
    email: 'dr.rohan.deshmukh@ayuraksha.io',
    name: 'Dr. Rohan Deshmukh',
    specialization: 'Internal Medicine & Preventive Care',
    licenseNumber: 'DMC-2018-33109',
    hospitalOrClinic: 'AyuRaksha Preventive Clinic',
    consultationFee: 500,
    bio: 'Internal medicine specialist focused on metabolic wellness, blood panels, and preventive care.',
  });

  const patientId = patient._id;

  // 3. Reset seeded records/prescriptions/timeline/appointments/contacts for idempotency
  await Promise.all([
    Record.deleteMany({ userId: patientId }),
    Prescription.deleteMany({ userId: patientId }),
    TimelineEvent.deleteMany({ userId: patientId }),
    Appointment.deleteMany({ patientId }),
    EmergencyContact.deleteMany({ patientId }),
  ]);

  // Delete prior consultation messages & consultations for this patient
  const existingConsults = await Consultation.find({ patientId }).select('_id');
  if (existingConsults.length > 0) {
    const consultIds = existingConsults.map((c) => c._id);
    await ConsultationMessage.deleteMany({ consultationId: { $in: consultIds } });
    await Consultation.deleteMany({ patientId });
  }

  // 4. Seed Prescriptions
  const rxList = await Prescription.insertMany([
    {
      userId: patientId,
      doctorName: 'Dr. Ananya Sharma',
      diagnosis: 'Acute Bronchitis & Mild Bronchial Asthma',
      notes: 'Avoid cold beverages and dust exposure. Use spacer with inhaler if needed. Follow up in 10 days.',
      status: 'active',
      date: daysFromNow(-4, 11, 30),
      medications: [
        {
          name: 'Budesonide + Formoterol Inhaler',
          dosage: '200 mcg / 6 mcg',
          frequency: '2 puffs twice daily',
          duration: '30 days',
          instructions: 'Rinse mouth with water after each inhalation.',
        },
        {
          name: 'Azithromycin',
          dosage: '500 mg',
          frequency: 'Once daily',
          duration: '5 days',
          instructions: 'Take 1 hour after lunch.',
        },
        {
          name: 'Montelukast + Levocetirizine',
          dosage: '10 mg / 5 mg',
          frequency: 'Once daily at bedtime',
          duration: '14 days',
          instructions: 'Take before sleep for airway allergy control.',
        },
      ],
    },
    {
      userId: patientId,
      doctorName: 'Dr. Rohan Deshmukh',
      diagnosis: 'Vitamin D Insufficiency & Preventive Metabolic Support',
      notes: 'Repeat 25-OH Vitamin D level after 8 weeks of supplementation.',
      status: 'active',
      date: daysFromNow(-12, 16, 0),
      medications: [
        {
          name: 'Cholecalciferol (Vitamin D3)',
          dosage: '60,000 IU',
          frequency: 'Once weekly',
          duration: '8 weeks',
          instructions: 'Take after a fatty meal on Sunday mornings.',
        },
        {
          name: 'Methylcobalamin + Folic Acid',
          dosage: '1500 mcg',
          frequency: 'Once daily',
          duration: '30 days',
          instructions: 'Take after breakfast.',
        },
        {
          name: 'Salbutamol Rescue Inhaler (PRN)',
          dosage: '100 mcg',
          frequency: 'As needed for wheezing',
          duration: 'Ongoing rescue',
          instructions: 'Keep accessible during travel and exercise.',
        },
      ],
    },
    {
      userId: patientId,
      doctorName: 'Dr. Ananya Sharma',
      diagnosis: 'Seasonal Viral Fever & Upper Respiratory Tract Infection',
      notes: 'Resolved completely after hydration and symptomatic treatment.',
      status: 'completed',
      date: daysFromNow(-48, 10, 15),
      medications: [
        {
          name: 'Paracetamol',
          dosage: '650 mg',
          frequency: 'SOS (max 3 times/day if fever > 100°F)',
          duration: '3 days',
          instructions: 'Maintain adequate oral hydration.',
        },
        {
          name: 'Pantoprazole',
          dosage: '40 mg',
          frequency: 'Once daily before breakfast',
          duration: '5 days',
          instructions: 'Take 30 minutes prior to breakfast.',
        },
      ],
    },
  ]);

  // 5. Seed Medical Records (Lab Reports, Chest X-Ray Scan, Discharge Summary)
  const recordsList = await Record.insertMany([
    {
      userId: patientId,
      title: 'Chest X-Ray (PA View) — Bronchial Evaluation',
      category: 'Scan',
      fileUrl: '/seed-docs/chest-xray-report.html',
      uploadDate: daysFromNow(-4, 10, 0),
      parsedData: {
        doctorName: 'Dr. Ananya Sharma',
        hospitalName: 'AyuRaksha Imaging & Diagnostics',
        summary:
          'Bilateral lung fields are clear with mild peribronchial wall thickening. No consolidation, pleural effusion, or pneumothorax observed.',
        aiAnalysis:
          'Radiograph screening indicates mild peribronchial thickening consistent with reactive airway inflammation / mild bronchitis. Cardiac silhouette and costophrenic angles appear normal. Clinical correlation by pulmonologist recommended.',
        triage: {
          level: 'ROUTINE',
          score: 0.24,
          recommendedSpecialty: 'Pulmonology',
        },
        xrayAnalysis: {
          findings: [
            { label: 'Consolidation', raw_score: 0.08, interpretation_note: 'Low probability' },
            { label: 'Effusion', raw_score: 0.05, interpretation_note: 'Clear costophrenic angles' },
            { label: 'Infiltration', raw_score: 0.29, interpretation_note: 'Mild peribronchial prominence' },
          ],
        },
      },
    },
    {
      userId: patientId,
      title: 'Complete Blood Count (CBC) & CRP Inflammatory Panel',
      category: 'Lab Report',
      fileUrl: '/seed-docs/cbc-lab-report.html',
      uploadDate: daysFromNow(-5, 9, 15),
      parsedData: {
        doctorName: 'Dr. Ananya Sharma',
        hospitalName: 'AyuRaksha Diagnostics & Pathology',
        summary:
          'Hemoglobin 14.6 g/dL (Normal), WBC 11,400 /uL (Mildly Elevated), CRP 14.2 mg/L (Elevated), Eosinophils 6.5%.',
        aiAnalysis:
          'Elevated CRP (14.2 mg/L) and borderline leukocytosis reflect active mild airway inflammation. Eosinophil level at 6.5% aligns with allergic airway sensitivity. Repeat CRP advised if symptoms persist beyond 7 days.',
        triage: {
          level: 'URGENT',
          score: 0.48,
          recommendedSpecialty: 'Pulmonology & General Medicine',
        },
        biomarkers: [
          { name: 'Hemoglobin', value: '14.6 g/dL', status: 'normal' },
          { name: 'WBC Count', value: '11,400 /uL', status: 'elevated' },
          { name: 'CRP', value: '14.2 mg/L', status: 'elevated' },
          { name: 'Platelets', value: '245,000 /uL', status: 'normal' },
        ],
      },
    },
    {
      userId: patientId,
      title: 'Fasting Lipid Profile, HbA1c & Vitamin D Panel',
      category: 'Lab Report',
      fileUrl: '/seed-docs/lipid-panel-report.html',
      uploadDate: daysFromNow(-14, 8, 30),
      parsedData: {
        doctorName: 'Dr. Rohan Deshmukh',
        hospitalName: 'AyuRaksha Preventive Health Lab',
        summary:
          'HbA1c 5.3% (Normal), Total Cholesterol 182 mg/dL, HDL 48 mg/dL, LDL 106 mg/dL, 25-OH Vitamin D 21 ng/mL (Insufficient).',
        aiAnalysis:
          'Cardiometabolic glycemic markers are within healthy range (HbA1c 5.3%). Serum 25-OH Vitamin D is insufficient at 21 ng/mL; weekly Cholecalciferol supplementation initiated.',
        triage: {
          level: 'ROUTINE',
          score: 0.18,
          recommendedSpecialty: 'Internal Medicine',
        },
        biomarkers: [
          { name: 'HbA1c', value: '5.3 %', status: 'normal' },
          { name: 'Total Cholesterol', value: '182 mg/dL', status: 'normal' },
          { name: 'LDL Cholesterol', value: '106 mg/dL', status: 'borderline' },
          { name: '25-OH Vitamin D', value: '21 ng/mL', status: 'low' },
        ],
      },
    },
    {
      userId: patientId,
      title: 'Outpatient Pulmonology & Allergy Consultation Summary',
      category: 'Discharge Summary',
      fileUrl: '/seed-docs/discharge-summary.html',
      uploadDate: daysFromNow(-4, 12, 0),
      parsedData: {
        doctorName: 'Dr. Ananya Sharma',
        hospitalName: 'AyuRaksha Medical Center, New Delhi',
        summary:
          'Evaluated for 4-day dry cough and wheezing. SpO2 98% on room air. Documented Penicillin & Sulfa drug allergies.',
        aiAnalysis:
          'Clinical summary confirms mild acute bronchitis with underlying allergic airway reactivity. Rescue inhaler and maintenance controller therapy prescribed; emergency Penicillin allergy warning reinforced.',
        triage: {
          level: 'ROUTINE',
          score: 0.22,
          recommendedSpecialty: 'Pulmonology',
        },
      },
    },
  ]);

  // 6. Seed Appointments (upcoming + completed)
  const appointmentsList = await Appointment.insertMany([
    {
      patientId,
      doctorId: drAnanya._id,
      recordId: recordsList[0]._id,
      urgency: 'ROUTINE',
      criticalityScore: 22,
      primaryCondition: 'Bronchitis & Inhaler Follow-Up Review',
      triageDetails: {
        clinicalSummary: 'Follow-up evaluation after 10 days of Budesonide/Formoterol therapy.',
        recommendedSpecialty: 'Pulmonology & Respiratory Medicine',
      },
      appointmentDate: daysFromNow(2, 11, 0),
      timeSlot: '11:00 AM',
      type: 'teleconsult',
      status: 'confirmed',
      patientNotes: 'Cough has reduced significantly; reviewing evening inhaler adherence.',
    },
    {
      patientId,
      doctorId: drRohan._id,
      recordId: recordsList[2]._id,
      urgency: 'ROUTINE',
      criticalityScore: 15,
      primaryCondition: 'Vitamin D & Preventive Metabolic Check',
      triageDetails: {
        clinicalSummary: 'Scheduled preventive follow-up for Vitamin D and lipid profile.',
        recommendedSpecialty: 'Internal Medicine & Preventive Care',
      },
      appointmentDate: daysFromNow(7, 16, 30),
      timeSlot: '04:30 PM',
      type: 'in_person',
      status: 'confirmed',
      patientNotes: 'Taking weekly Vitamin D3 60,000 IU as advised.',
    },
    {
      patientId,
      doctorId: drAnanya._id,
      recordId: recordsList[1]._id,
      urgency: 'URGENT',
      criticalityScore: 48,
      primaryCondition: 'Persistent Dry Cough & Elevated CRP Evaluation',
      triageDetails: {
        clinicalSummary: 'Initial diagnostic evaluation with CBC, CRP, and Chest X-Ray PA.',
        recommendedSpecialty: 'Pulmonology & Respiratory Medicine',
      },
      appointmentDate: daysFromNow(-4, 10, 30),
      timeSlot: '10:30 AM',
      type: 'in_person',
      status: 'completed',
      doctorNotes: 'Started controller inhaler and short Azithromycin course; SpO2 98%.',
    },
  ]);

  // 7. Seed Chronological Timeline Events
  await TimelineEvent.insertMany([
    {
      userId: patientId,
      eventType: 'appointment',
      title: 'Upcoming Teleconsultation: Dr. Ananya Sharma (Pulmonology Follow-up)',
      date: daysFromNow(2, 11, 0),
      referenceId: appointmentsList[0]._id,
    },
    {
      userId: patientId,
      eventType: 'prescription',
      title: 'Prescription Issued: Acute Bronchitis & Inhaler Maintenance (Dr. Ananya Sharma)',
      date: daysFromNow(-4, 11, 30),
      referenceId: rxList[0]._id,
    },
    {
      userId: patientId,
      eventType: 'scan',
      title: 'Chest X-Ray (PA View) Reviewed — Mild Peribronchial Thickening',
      date: daysFromNow(-4, 10, 0),
      referenceId: recordsList[0]._id,
    },
    {
      userId: patientId,
      eventType: 'lab_report',
      title: 'CBC & CRP Lab Panel Uploaded (CRP: 14.2 mg/L)',
      date: daysFromNow(-5, 9, 15),
      referenceId: recordsList[1]._id,
    },
    {
      userId: patientId,
      eventType: 'prescription',
      title: 'Preventive Regimen: Vitamin D3 & Methylcobalamin (Dr. Rohan Deshmukh)',
      date: daysFromNow(-12, 16, 0),
      referenceId: rxList[1]._id,
    },
    {
      userId: patientId,
      eventType: 'lab_report',
      title: 'Fasting Lipid Profile & HbA1c Completed (HbA1c: 5.3%)',
      date: daysFromNow(-14, 8, 30),
      referenceId: recordsList[2]._id,
    },
  ]);

  // 8. Seed Consultation Thread with Dr. Ananya Sharma
  const consultation = await Consultation.create({
    patientId,
    doctorId: drAnanya._id,
    status: 'active',
    lastMessage: 'Your chest X-ray looks reassuring—continue the inhaler twice daily and let me know before Friday.',
    lastMessageAt: daysFromNow(-1, 18, 20),
    lastSenderId: drAnanya._id,
  });

  await ConsultationMessage.insertMany([
    {
      consultationId: consultation._id,
      senderId: patientId,
      senderRole: 'patient',
      recipientId: drAnanya._id,
      text: 'Hello Dr. Sharma, I uploaded my Chest X-Ray PA view and CBC/CRP report from AyuRaksha Diagnostics.',
      recordAttachment: {
        recordId: recordsList[0]._id,
        title: recordsList[0].title,
        fileUrl: recordsList[0].fileUrl,
        category: recordsList[0].category,
      },
      read: true,
      createdAt: daysFromNow(-2, 14, 10),
    },
    {
      consultationId: consultation._id,
      senderId: drAnanya._id,
      senderRole: 'doctor',
      recipientId: patientId,
      text: 'Thank you, Vikas. Your chest X-ray looks reassuring—only mild bronchial wall prominence with no effusion or consolidation. Continue the Budesonide/Formoterol inhaler twice daily.',
      read: true,
      createdAt: daysFromNow(-1, 18, 20),
    },
    {
      consultationId: consultation._id,
      senderId: drAnanya._id,
      senderRole: 'doctor',
      recipientId: patientId,
      text: 'Your chest X-ray looks reassuring—continue the inhaler twice daily and let me know before Friday.',
      read: false,
      createdAt: daysFromNow(-1, 18, 22),
    },
  ]);

  // 9. Seed Emergency SOS Contacts
  await EmergencyContact.insertMany([
    {
      patientId,
      contactName: 'Sunita Baboria',
      phone: '+91-9810045678',
      email: 'sunita.baboria@example.com',
      relationship: 'Mother',
      isPrimary: true,
      notificationConsent: true,
      channels: { sms: true, email: true, push: true },
    },
    {
      patientId,
      contactName: 'Rahul Baboria',
      phone: '+91-9810098765',
      email: 'rahul.baboria@example.com',
      relationship: 'Brother',
      isPrimary: false,
      notificationConsent: true,
      channels: { sms: true, email: true, push: true },
    },
  ]);

  console.log('\nSeed completed successfully for:', TARGET_EMAIL);
  console.log({
    patientId: String(patientId),
    emergencyToken: verifyUser.emergencyToken,
    prescriptions: rxList.length,
    records: recordsList.length,
    appointments: appointmentsList.length,
    timelineEvents: 6,
    emergencyContacts: 2,
    consultationMessages: 3,
    passwordVerified: passwordValid,
  });

  await mongoose.disconnect();
}

seedPatientData().catch((err) => {
  console.error('Failed to seed patient data:', err);
  process.exit(1);
});
