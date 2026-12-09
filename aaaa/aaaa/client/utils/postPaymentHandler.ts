import { checkUserStatus, isUserSubscribed } from '../services/userStatusApi';

export interface PostPaymentResult {
  active: boolean;
  mobile: string;
  statusData: any;
}

export const handlePostPaymentFlow = async (
  msisdn: string,
  portalId: string | number,
): Promise<PostPaymentResult> => {
  try {
    const statusData = await checkUserStatus(msisdn, portalId);
    const isActive = isUserSubscribed(statusData);

    if (isActive) {
      localStorage.setItem('isSubscribed', 'true');
      localStorage.setItem('userMobile', msisdn);
      localStorage.setItem('subscriptionData', JSON.stringify(statusData));
      return { active: true, mobile: msisdn, statusData };
    }

    localStorage.removeItem('isSubscribed');
    localStorage.removeItem('userMobile');
    localStorage.removeItem('subscriptionData');
    return { active: false, mobile: msisdn, statusData: null };
  } catch {
    localStorage.removeItem('isSubscribed');
    localStorage.removeItem('userMobile');
    localStorage.removeItem('subscriptionData');
    return { active: false, mobile: msisdn, statusData: null };
  }
};
