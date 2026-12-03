[System.Serializable]
public class RegisterStudentRequestDTO
{
    public string dni, email, password, firstName, lastName, telefono;
    public int institutionId, courseId;
    public int? careerId;
}
