import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { createApp } from '../src/app.js';
import { prisma } from '../src/lib/prisma.js';

let server: http.Server;
let baseUrl = '';

async function req(path: string, method = 'GET', body?: unknown, token?: string) {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (token) headers.Authorization = `Bearer ${token}`;
  const res = await fetch(`${baseUrl}${path}`, {
    method,
    headers,
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await res.json().catch(() => ({}));
  return { status: res.status, data };
}

describe('AgriDirect Complete B2B Workflows & Authorization', () => {
  before(async () => {
    const app = createApp();
    server = app.listen(0);
    await new Promise<void>((resolve) => server.once('listening', () => resolve()));
    const addr = server.address() as { port: number };
    baseUrl = `http://127.0.0.1:${addr.port}/api`;
  });

  after(async () => {
    server.close();
    server.closeAllConnections?.();
    await prisma.$disconnect();
  });

  it('Enforces RBAC: Farmer cannot access Admin endpoints', async () => {
    const login = await req('/auth/login', 'POST', { email: 'ravi@agridirect.in', password: 'Demo@123' });
    assert.equal(login.status, 200);
    const farmerToken = login.data.token as string;

    const adminAttempt = await req('/admin/overview', 'GET', undefined, farmerToken);
    assert.equal(adminAttempt.status, 403);
  });

  it('Workflow A: Direct Farmer-to-Buyer Trade (Offer -> Counter -> Accept -> Order -> Delivery -> Demo Payment -> Review)', async () => {
    const farmerLogin = await req('/auth/login', 'POST', { email: 'ravi@agridirect.in', password: 'Demo@123' });
    const buyerLogin = await req('/auth/login', 'POST', { email: 'buyer@agridirect.in', password: 'Demo@123' });
    const farmerToken = farmerLogin.data.token as string;
    const buyerToken = buyerLogin.data.token as string;

    // Farmer adds a product
    const prodRes = await req(
      '/marketplace/products',
      'POST',
      {
        name: 'Test Vine Tomatoes',
        category: 'Vegetables',
        variety: 'Hybrid-99',
        description: 'Fresh test tomatoes for workflow verification',
        quantity: 2.5,
        unit: 'tonne', // 2,500 kg
        askingPricePerKg: 30,
        qualityGrade: 'Grade A',
        harvestDate: new Date().toISOString().slice(0, 10),
      },
      farmerToken
    );
    assert.equal(prodRes.status, 201);
    assert.equal(prodRes.data.product.availableQtyKg, 2500);
    const productId = prodRes.data.product.id as string;

    // Buyer submits offer at ₹27/kg for 1,500 kg
    const offerRes = await req(
      '/trade/offers',
      'POST',
      { productId, quantityKg: 1500, pricePerKg: 27, message: 'Initial test offer' },
      buyerToken
    );
    assert.equal(offerRes.status, 201);
    const negotiationId = offerRes.data.negotiation.id as string;

    // Farmer counter-offers ₹29/kg for 2,000 kg
    const counterRes = await req(
      `/trade/negotiations/${negotiationId}/counter`,
      'POST',
      { pricePerKg: 29, quantityKg: 2000, message: 'Counter at ₹29 for 2000 kg' },
      farmerToken
    );
    assert.equal(counterRes.status, 200);

    // Buyer accepts deal -> generates Order
    const acceptRes = await req(`/trade/negotiations/${negotiationId}/accept`, 'POST', {}, buyerToken);
    assert.equal(acceptRes.status, 200);
    const orderId = acceptRes.data.order.id as string;
    assert.equal(acceptRes.data.order.totalValue, 58000);

    // Order status updated to DELIVERED
    const statusRes = await req(`/trade/orders/${orderId}/status`, 'PATCH', { status: 'DELIVERED' }, farmerToken);
    assert.equal(statusRes.status, 200);

    // Buyer completes demo payment
    const payRes = await req(`/trust/orders/${orderId}/pay`, 'POST', { method: 'DEMO_UPI_ESCROW' }, buyerToken);
    assert.equal(payRes.status, 201);
    assert.equal(payRes.data.payment.isDemoMode, true);

    // Both parties review
    const rev1 = await req('/trust/reviews', 'POST', { orderId, rating: 5, comment: 'Great quality' }, buyerToken);
    assert.equal(rev1.status, 201);
    const rev2 = await req('/trust/reviews', 'POST', { orderId, rating: 5, comment: 'Prompt demo payment' }, farmerToken);
    assert.equal(rev2.status, 201);
  });

  it('Workflow B & C & D & E & F: Demand-to-Harvest, Reverse Auction, Waste Rescue, Logistics Pooling, and QR Traceability', async () => {
    const farmerLogin = await req('/auth/login', 'POST', { email: 'ravi@agridirect.in', password: 'Demo@123' });
    const buyerLogin = await req('/auth/login', 'POST', { email: 'grocery@agridirect.in', password: 'Demo@123' });
    const farmerToken = farmerLogin.data.token as string;
    const buyerToken = buyerLogin.data.token as string;

    // Workflow B: Demand-to-Harvest matching
    const matchRes = await req('/intelligence/demand-harvest-matches');
    assert.equal(matchRes.status, 200);
    assert.ok(Array.isArray(matchRes.data.matches) && matchRes.data.matches.length > 0);

    // Workflow C: Reverse auction bid check
    const aucRes = await req('/trade/auctions');
    assert.equal(aucRes.status, 200);
    assert.ok(aucRes.data.auctions.length > 0);

    // Workflow D: Waste rescue listing & claim
    const rescueList = await req('/supply-chain/waste-rescue');
    assert.equal(rescueList.status, 200);
    const listingId = rescueList.data.listings[0].id as string;
    const claimRes = await req(
      `/supply-chain/waste-rescue/${listingId}/claim`,
      'POST',
      { requestedQtyKg: 200 },
      buyerToken
    );
    assert.equal(claimRes.status, 201);
    const claimId = claimRes.data.claim.id as string;
    const acceptClaim = await req(
      `/supply-chain/waste-rescue/claims/${claimId}`,
      'PATCH',
      { action: 'ACCEPT' },
      farmerToken
    );
    assert.equal(acceptClaim.status, 200);

    // Workflow E: Smart Logistics Pooling
    const poolRes = await req('/supply-chain/pooling');
    assert.equal(poolRes.status, 200);
    assert.ok(Array.isArray(poolRes.data.recommendations));

    // Workflow F: Public QR Traceability hides private PII
    const traceRes = await req('/trust/trace/demo-trace-1');
    assert.equal(traceRes.status, 200);
    assert.equal(traceRes.data.traceability.phone, undefined);
    assert.ok(traceRes.data.traceability.batchCode);

    // Public Farm Passport
    const passportRes = await req('/trust/passport/AGRI-FP-1001');
    assert.equal(passportRes.status, 200);
    assert.equal(passportRes.data.passport.farmName, 'Ravi Farms');
  });

  it('Upgraded Intelligence: AgriGrade AI, Digital Twin, Buyer Specs, Price Forecast, Buyer Reverse Auctions, Green Impact & Admin Monitoring', async () => {
    const farmerLogin = await req('/auth/login', 'POST', { email: 'ravi@agridirect.in', password: 'Demo@123' });
    const buyerLogin = await req('/auth/login', 'POST', { email: 'buyer@agridirect.in', password: 'Demo@123' });
    const adminLogin = await req('/auth/login', 'POST', { email: 'admin@agridirect.in', password: 'Demo@123' });
    const farmerToken = farmerLogin.data.token as string;
    const buyerToken = buyerLogin.data.token as string;
    const adminToken = adminLogin.data.token as string;

    // 1. Live platform stats
    const statsRes = await req('/marketplace/stats');
    assert.equal(statsRes.status, 200);
    assert.ok(statsRes.data.stats.verifiedFarmers >= 1);

    // 2. Farmer "What Should I Do Today?"
    const dailyRes = await req('/intelligence/farmer-daily-actions', 'GET', undefined, farmerToken);
    assert.equal(dailyRes.status, 200);
    assert.ok(Array.isArray(dailyRes.data.actions));

    // 3. Buyer-Specific Quality Specs
    const specRes = await req(
      '/intelligence/buyer-specs',
      'POST',
      {
        cropType: 'Bottle Gourd',
        preferredSizeRange: '25-35 cm',
        acceptableMaturity: 'SUITABLE_MATURITY',
        qualityGrade: 'Grade A',
        requiredQtyKg: 1000,
        minPricePerKg: 18,
        maxPricePerKg: 25,
        deliveryLocation: 'Bengaluru DC',
      },
      buyerToken
    );
    assert.equal(specRes.status, 201);

    // 4. AgriGrade AI (Bottle Gourd oversized triggers POTENTIALLY_OVER_MATURE + alternative buyers)
    const gradeRes = await req(
      '/intelligence/quality-analyze',
      'POST',
      {
        cropType: 'Bottle Gourd',
        lengthCm: 48,
        diameterCm: 12,
        maturityObservation: 'OVER_MATURE',
        notes: 'Large gourd with slightly woody rind',
      },
      farmerToken
    );
    assert.equal(gradeRes.status, 201);
    assert.equal(gradeRes.data.assessment.assessmentCategory, 'POTENTIALLY_OVER_MATURE');
    assert.ok(gradeRes.data.marketAcceptance.alternativeBuyers.length > 0);

    // 5. 7-factor Smart Opportunity Engine
    const oppRes = await req('/intelligence/opportunities', 'GET', undefined, farmerToken);
    assert.equal(oppRes.status, 200);
    assert.equal(oppRes.data.opportunities[0].factors.length, 7);

    // 6. Price Forecast & 3-Scenario Profitability Simulator
    const fcRes = await req('/intelligence/price-forecast?crop=Tomatoes');
    assert.equal(fcRes.status, 200);
    assert.ok(fcRes.data.series.length >= 9);

    const profRes = await req(
      '/intelligence/profitability',
      'POST',
      { cropName: 'Tomatoes', landAreaAcres: 4, expectedYieldKg: 10000, expectedPricePerKg: 28, packagingCost: 5000, storageCost: 3000 },
      farmerToken
    );
    assert.equal(profRes.status, 200);
    assert.equal(profRes.data.result.scenarios.length, 3);

    // 7. AI Farm Digital Twin
    const twinRes = await req(
      '/intelligence/digital-twin',
      'POST',
      { cropType: 'Tomatoes', farmAreaAcres: 5, historicalYieldKgPerAcre: 3200 },
      farmerToken
    );
    assert.equal(twinRes.status, 201);
    assert.ok(twinRes.data.scenarios.baselineKg > 0);

    // 8. Buyer-Led Reverse Auction + Farmer Bid + Award
    const braRes = await req(
      '/trade/buyer-auctions',
      'POST',
      { title: 'Test Reverse Auction', cropName: 'Tomatoes', requiredQtyKg: 1000, maxBudgetPerKg: 30 },
      buyerToken
    );
    assert.equal(braRes.status, 201);
    const braId = braRes.data.auction.id as string;

    const fBidRes = await req(
      `/trade/buyer-auctions/${braId}/bids`,
      'POST',
      { offeredPricePerKg: 27, offeredQtyKg: 1000, qualityGrade: 'Grade A' },
      farmerToken
    );
    assert.equal(fBidRes.status, 201);
    assert.ok(fBidRes.data.bid.compositeScore > 0);

    const awardRes = await req(`/trade/buyer-auctions/${braId}/bids/${fBidRes.data.bid.id}/award`, 'POST', {}, buyerToken);
    assert.equal(awardRes.status, 200);
    assert.ok(awardRes.data.order.orderNumber);

    // 9. Waste Rescue safety block
    const unsafeRes = await req(
      '/supply-chain/waste-rescue',
      'POST',
      { productName: 'Spoiled Lot', availableQtyKg: 100, condition: 'NON_CONSUMPTION_ONLY' },
      farmerToken
    );
    assert.equal(unsafeRes.status, 400);

    // 10. Green Impact Score & Financial Intelligence & Admin Monitoring
    const greenRes = await req('/supply-chain/sustainability');
    assert.equal(greenRes.status, 200);
    assert.ok(typeof greenRes.data.greenImpactScore === 'number');

    const payFinRes = await req('/trust/payments', 'GET', undefined, farmerToken);
    assert.equal(payFinRes.status, 200);
    assert.ok(payFinRes.data.financialSummary);

    const monRes = await req('/admin/monitoring', 'GET', undefined, adminToken);
    assert.equal(monRes.status, 200);
    assert.ok(Array.isArray(monRes.data.qualityAssessments));
  });

  it('Smart Logistics & Driver Module: Complete 13-step workflow + RBAC + atomic lock + GPS stop + OTP + Admin oversight', async () => {
    const farmerLogin = await req('/auth/login', 'POST', { email: 'ravi@agridirect.in', password: 'Demo@123' });
    const buyerLogin = await req('/auth/login', 'POST', { email: 'buyer@agridirect.in', password: 'Demo@123' });
    const driver1Login = await req('/auth/login', 'POST', { email: 'driver@agridirect.in', password: 'Demo@123' });
    const driver2Login = await req('/auth/login', 'POST', { email: 'driver2@agridirect.in', password: 'Demo@123' });
    const pendingDriverLogin = await req('/auth/login', 'POST', { email: 'newdriver@agridirect.in', password: 'Demo@123' });
    const adminLogin = await req('/auth/login', 'POST', { email: 'admin@agridirect.in', password: 'Demo@123' });

    const farmerToken = farmerLogin.data.token as string;
    const buyerToken = buyerLogin.data.token as string;
    const driver1Token = driver1Login.data.token as string;
    const driver2Token = driver2Login.data.token as string;
    const pendingDriverToken = pendingDriverLogin.data.token as string;
    const adminToken = adminLogin.data.token as string;

    assert.equal(driver1Login.status, 200);
    assert.equal(driver1Login.data.user.role, 'DRIVER');

    // 1. Buyer gets pickup options & Smart Truck recommendations with transparent fare breakdown
    const pickupOpts = await req('/driver-logistics/pickup-options', 'GET', undefined, buyerToken);
    assert.equal(pickupOpts.status, 200);
    assert.ok(pickupOpts.data.farmers.length > 0);
    const firstFarmer = pickupOpts.data.farmers[0];

    const recRes = await req(
      '/driver-logistics/recommend-trucks',
      'POST',
      {
        quantityKg: 1500,
        requiresRefrigeration: false,
        pickupLat: firstFarmer.latitude,
        pickupLng: firstFarmer.longitude,
        destLat: 12.9716,
        destLng: 77.5946,
      },
      buyerToken
    );
    assert.equal(recRes.status, 200);
    assert.ok(recRes.data.options.length > 0);
    const chosenTruck = recRes.data.options[0];
    assert.ok(chosenTruck.farePerTruck.totalPayable > 0);

    // RBAC: Farmer CANNOT create or pay for truck bookings
    const farmerBookAttempt = await req(
      '/driver-logistics/bookings',
      'POST',
      {
        farmerId: firstFarmer.id,
        vehicleId: chosenTruck.vehicleId,
        produceName: 'Tomatoes',
        quantityKg: 1500,
        pickupAddress: 'Kolar',
        pickupDistrict: 'Kolar',
        destinationAddress: 'Bengaluru',
        destinationDistrict: 'Bengaluru',
        expectedPickupDate: new Date().toISOString(),
        expectedDeliveryDate: new Date().toISOString(),
      },
      farmerToken
    );
    assert.equal(farmerBookAttempt.status, 403);

    // 2. Buyer creates booking & confirms payment (ONLY Buyer can pay)
    const bookRes = await req(
      '/driver-logistics/bookings',
      'POST',
      {
        farmerId: firstFarmer.id,
        vehicleId: chosenTruck.vehicleId,
        produceName: 'Grade A Tomatoes',
        quantityKg: 1500,
        requiresRefrigeration: false,
        pickupAddress: `${firstFarmer.farmName}, ${firstFarmer.farmLocation}`,
        pickupDistrict: firstFarmer.district,
        pickupLat: firstFarmer.latitude,
        pickupLng: firstFarmer.longitude,
        destinationAddress: 'FreshMart Bengaluru DC',
        destinationDistrict: 'Bengaluru',
        destLat: 12.9716,
        destLng: 77.5946,
        expectedPickupDate: new Date(Date.now() + 86400000).toISOString(),
        expectedDeliveryDate: new Date(Date.now() + 2 * 86400000).toISOString(),
      },
      buyerToken
    );
    assert.equal(bookRes.status, 201);
    const bookingId = bookRes.data.booking.id as string;

    const farmerPayAttempt = await req(`/driver-logistics/bookings/${bookingId}/pay`, 'POST', {}, farmerToken);
    assert.equal(farmerPayAttempt.status, 403);

    const payRes = await req(`/driver-logistics/bookings/${bookingId}/pay`, 'POST', {}, buyerToken);
    assert.equal(payRes.status, 200);
    assert.equal(payRes.data.booking.paymentStatus, 'PAID');

    // 3. Unverified driver CANNOT accept confirmed bookings
    const pendingAccept = await req(`/driver-logistics/driver/bookings/${bookingId}/accept`, 'POST', {}, pendingDriverToken);
    assert.equal(pendingAccept.status, 403);

    // 4. Verified driver accepts booking -> second driver gets 409 conflict
    const acceptRes = await req(`/driver-logistics/driver/bookings/${bookingId}/accept`, 'POST', {}, driver1Token);
    assert.equal(acceptRes.status, 201);
    const tripId = acceptRes.data.trip.id as string;
    const deliveryOtp = acceptRes.data.trip.deliveryOtp as string;
    assert.ok(deliveryOtp.length === 4);

    const duplicateAccept = await req(`/driver-logistics/driver/bookings/${bookingId}/accept`, 'POST', {}, driver2Token);
    assert.equal(duplicateAccept.status, 409);

    // 5. Farmer views tracking at ₹0 cost & digitally confirms pickup
    const farmerTrack = await req('/driver-logistics/farmer-tracking', 'GET', undefined, farmerToken);
    assert.equal(farmerTrack.status, 200);
    const tracked = farmerTrack.data.bookings.find((b: { id: string }) => b.id === bookingId);
    assert.ok(tracked);
    assert.equal(tracked.farmerChargeInr, 0);

    // Driver arrives at pickup & shares GPS
    const stagePickup = await req(
      `/driver-logistics/driver/trips/${tripId}/status`,
      'PATCH',
      { status: 'ARRIVED_AT_PICKUP' },
      driver1Token
    );
    assert.equal(stagePickup.status, 200);

    const gpsRes = await req(
      `/driver-logistics/driver/trips/${tripId}/location`,
      'POST',
      { isSimulated: true },
      driver1Token
    );
    assert.equal(gpsRes.status, 201);

    const farmerConfirm = await req(
      `/driver-logistics/trips/${tripId}/farmer-confirm-pickup`,
      'POST',
      { notes: 'Loaded 60 crates cleanly.' },
      farmerToken
    );
    assert.equal(farmerConfirm.status, 200);
    assert.equal(farmerConfirm.data.trip.pickupConfirmedByFarmer, true);

    // Driver progresses to ARRIVED_AT_DESTINATION
    const stageTransit = await req(`/driver-logistics/driver/trips/${tripId}/status`, 'PATCH', { status: 'IN_TRANSIT' }, driver1Token);
    assert.equal(stageTransit.status, 200);
    const stageArrived = await req(
      `/driver-logistics/driver/trips/${tripId}/status`,
      'PATCH',
      { status: 'ARRIVED_AT_DESTINATION' },
      driver1Token
    );
    assert.equal(stageArrived.status, 200);

    // 6. Buyer verifies delivery via OTP -> stops location sharing & credits driver earnings
    const badOtp = await req(
      `/driver-logistics/trips/${tripId}/buyer-verify-delivery`,
      'POST',
      { otp: '0000' },
      buyerToken
    );
    assert.equal(badOtp.status, 400);

    const verifyRes = await req(
      `/driver-logistics/trips/${tripId}/buyer-verify-delivery`,
      'POST',
      { otp: deliveryOtp },
      buyerToken
    );
    assert.equal(verifyRes.status, 200);
    assert.equal(verifyRes.data.updatedTrip.status, 'DELIVERY_COMPLETED');
    assert.equal(verifyRes.data.updatedTrip.locationSharingActive, false);
    assert.ok(verifyRes.data.earning.netEarning > 0);

    // Location sharing blocked after completion
    const postCompleteGps = await req(
      `/driver-logistics/driver/trips/${tripId}/location`,
      'POST',
      { isSimulated: true },
      driver1Token
    );
    assert.equal(postCompleteGps.status, 400);

    // 7. Driver emergency report & Admin oversight
    const emergRes = await req(
      '/driver-logistics/driver/emergencies',
      'POST',
      { tripId, reportType: 'DELAY', description: 'Minor toll gate queue delay (test).' },
      driver1Token
    );
    assert.equal(emergRes.status, 201);

    const adminOverview = await req('/driver-logistics/admin/overview', 'GET', undefined, adminToken);
    assert.equal(adminOverview.status, 200);
    assert.ok(adminOverview.data.analytics.totalDrivers >= 4);

    const resolveRes = await req(
      `/driver-logistics/admin/emergencies/${emergRes.data.report.id}`,
      'PATCH',
      { status: 'RESOLVED', adminNotes: 'Acknowledged in test.' },
      adminToken
    );
    assert.equal(resolveRes.status, 200);
    assert.equal(resolveRes.data.report.status, 'RESOLVED');
  });
});
